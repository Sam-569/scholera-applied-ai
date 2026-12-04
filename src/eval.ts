import { mkdirSync, writeFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { loadAnswers, loadQuestions } from "./data";
import { gradeAnswer, getLastUsage } from "./grader";

const DELAY_MS = 5000;
const MAX_RETRIES = 4;

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function isRateLimitError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);

  return (
    message.includes("429") ||
    message.includes("RESOURCE_EXHAUSTED") ||
    message.toLowerCase().includes("rate limit")
  );
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

type Usage = {
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
};

type GradeAttempt = {
  result: Awaited<ReturnType<typeof gradeAnswer>> | null;
  usage: Usage;
  retries: number;
  apiCalls: number;
  successfulApiCalls: number;
  error: string | null;
};

async function gradeWithRetry(
  question: Parameters<typeof gradeAnswer>[0],
  answer: string,
): Promise<GradeAttempt> {
  let retries = 0;
  let apiCalls = 0;
  let successfulApiCalls = 0;

  const usage: Usage = {
    inputTokens: 0,
    outputTokens: 0,
    totalTokens: 0,
  };

  for (let attempt = 0; attempt <= MAX_RETRIES; attempt++) {
    apiCalls++;

    try {
      const result = await gradeAnswer(question, answer);

      successfulApiCalls++;

      const currentUsage = getLastUsage();

      usage.inputTokens += currentUsage.inputTokens;
      usage.outputTokens += currentUsage.outputTokens;
      usage.totalTokens += currentUsage.totalTokens;

      return {
        result,
        usage,
        retries,
        apiCalls,
        successfulApiCalls,
        error: null,
      };
    } catch (error) {
      const currentUsage = getLastUsage();

      usage.inputTokens += currentUsage.inputTokens;
      usage.outputTokens += currentUsage.outputTokens;
      usage.totalTokens += currentUsage.totalTokens;

      if (!isRateLimitError(error) || attempt === MAX_RETRIES) {
        return {
          result: null,
          usage,
          retries,
          apiCalls,
          successfulApiCalls,
          error: errorMessage(error),
        };
      }

      retries++;

      const waitTime = 10000 * Math.pow(2, attempt);

      console.log(
        `\nRate limit reached. Retrying in ${waitTime / 1000} seconds...`,
      );

      await sleep(waitTime);
    }
  }

  return {
    result: null,
    usage,
    retries,
    apiCalls,
    successfulApiCalls,
    error: "Grading failed after retries.",
  };
}

const questions = loadQuestions();
const answers = loadAnswers();

const results: {
  id: string;
  professorScore: number;
  aiScore: number;
  raw: string;
  latencyMs: number;
  retries: number;
  inputTokens: number;
  outputTokens: number;
  totalTokens: number;
}[] = [];

const failures: {
  id: string;
  professorScore: number;
  reason: string;
  raw?: string;
}[] = [];

const latencies: number[] = [];

let totalRetries = 0;
let totalApiCalls = 0;
let successfulApiCalls = 0;

let totalInputTokens = 0;
let totalOutputTokens = 0;
let totalTokens = 0;

mkdirSync("results", { recursive: true });

function saveResults() {
  writeFileSync(
    "results/token-performance-run.json",
    JSON.stringify(results, null, 2),
  );

  writeFileSync(
    "results/token-performance-failures.json",
    JSON.stringify(failures, null, 2),
  );
}

const evaluationStart = performance.now();

for (let i = 0; i < answers.length; i++) {
  const a = answers[i];

  const question = questions.find((q) => q.id === a.questionId);

  if (!question) {
    throw new Error(`Question not found: ${a.questionId}`);
  }

  const start = performance.now();

  const attempt = await gradeWithRetry(question, a.answer);

  const latencyMs = performance.now() - start;

  latencies.push(latencyMs);

  totalRetries += attempt.retries;
  totalApiCalls += attempt.apiCalls;
  successfulApiCalls += attempt.successfulApiCalls;

  totalInputTokens += attempt.usage.inputTokens;
  totalOutputTokens += attempt.usage.outputTokens;
  totalTokens += attempt.usage.totalTokens;

  if (attempt.error !== null) {
    failures.push({
      id: a.id,
      professorScore: a.professorScore,
      reason: attempt.error,
    });

    console.error(`\nAPI failure on answer ${a.id}: ${attempt.error}`);
  } else if (
    attempt.result === null ||
    !Number.isInteger(attempt.result.score) ||
    attempt.result.score === null ||
    attempt.result.score < 0 ||
    attempt.result.score > 4
  ) {
    failures.push({
      id: a.id,
      professorScore: a.professorScore,
      reason: "The grader returned an invalid or unparseable score.",
      raw: attempt.result?.raw,
    });

    console.error(`\nInvalid score returned for answer ${a.id}.`);
  } else {
    results.push({
      id: a.id,
      professorScore: a.professorScore,
      aiScore: attempt.result.score,
      raw: attempt.result.raw,
      latencyMs: Number(latencyMs.toFixed(2)),
      retries: attempt.retries,
      inputTokens: attempt.usage.inputTokens,
      outputTokens: attempt.usage.outputTokens,
      totalTokens: attempt.usage.totalTokens,
    });
  }

  // Save after every answer, including failed answers.
  saveResults();

  process.stdout.write(
    `\rProgress: ${i + 1}/${answers.length} | Valid: ${results.length} | Failed: ${failures.length}`,
  );

  if (i < answers.length - 1) {
    await sleep(DELAY_MS);
  }
}

const totalTimeMs = performance.now() - evaluationStart;

const averageLatencyMs =
  latencies.length > 0
    ? latencies.reduce((sum, value) => sum + value, 0) / latencies.length
    : 0;

const metrics = {
  totalAnswers: answers.length,
  successfulAnswers: results.length,
  failedAnswers: failures.length,

  totalApiCalls,
  successfulApiCalls,
  failedApiCalls: totalApiCalls - successfulApiCalls,

  totalRetries,

  totalEvaluationTimeSeconds: Number((totalTimeMs / 1000).toFixed(2)),

  averageLatencyMs: Number(averageLatencyMs.toFixed(2)),

  minLatencyMs: Number(
    (latencies.length > 0 ? Math.min(...latencies) : 0).toFixed(2),
  ),

  maxLatencyMs: Number(
    (latencies.length > 0 ? Math.max(...latencies) : 0).toFixed(2),
  ),

  delayBetweenRequestsMs: DELAY_MS,

  averageEndToEndTimePerAnswerMs: Number(
    (totalTimeMs / Math.max(answers.length, 1)).toFixed(2),
  ),

  totalInputTokens,
  totalOutputTokens,
  totalTokens,

  averageTokensPerAnswer: Number(
    (totalTokens / Math.max(successfulApiCalls, 1)).toFixed(2),
  ),
};

writeFileSync(
  "results/token-performance-metrics.json",
  JSON.stringify(metrics, null, 2),
);

console.log("\n\n========== PERFORMANCE REPORT ==========");
console.log(`Total answers: ${metrics.totalAnswers}`);
console.log(
  `Successfully graded: ${metrics.successfulAnswers}/${metrics.totalAnswers}`,
);
console.log(`Failed answers: ${metrics.failedAnswers}`);
console.log(`Total API calls: ${metrics.totalApiCalls}`);
console.log(`Successful API calls: ${metrics.successfulApiCalls}`);
console.log(`Failed API calls: ${metrics.failedApiCalls}`);
console.log(`Retries: ${metrics.totalRetries}`);

console.log(
  `Total evaluation time: ${metrics.totalEvaluationTimeSeconds} seconds`,
);

console.log(`Average grading latency: ${metrics.averageLatencyMs} ms`);
console.log(`Minimum latency: ${metrics.minLatencyMs} ms`);
console.log(`Maximum latency: ${metrics.maxLatencyMs} ms`);

console.log(`Total input tokens: ${metrics.totalInputTokens}`);
console.log(`Total output tokens: ${metrics.totalOutputTokens}`);
console.log(`Total tokens: ${metrics.totalTokens}`);

console.log(
  `Average tokens per API response: ${metrics.averageTokensPerAnswer}`,
);

console.log("========================================");

if (results.length === answers.length) {
  console.log("\nPerformance evaluation completed successfully.");
} else {
  console.log("\nPerformance evaluation completed with failures.");
  console.log("Check results/token-performance-failures.json");
}
