# AI Short-Answer Grader

An LLM-powered grading system that evaluates short student answers against a professor-defined rubric using the Google Gemini API.

The project investigates the reliability of automated grading, improves the original grader, evaluates its agreement with professor scores, and measures latency and token usage.

## Project Overview

- Three introductory Data Structures questions.
- 60 student answers with professor-assigned reference scores.
- Scores range from 0 to 4.
- Rubric-based grading with partial-credit guidance.
- Structured output parsing and validation.
- Evaluation of accuracy, latency, and token usage.

## Improvements

The grader was improved iteratively:

- **V1:** Full rubric instructions, structured scoring, and robust response parsing.
- **V2:** Additional instructions for rubric adherence and untrusted student input.
- **V3:** Question-specific scoring boundaries to improve partial-credit consistency.

Automated tests cover plain-text responses, JSON, Markdown code fences, malformed JSON, and invalid scores.

## Evaluation Results

| Metric              | Original |     V1 |     V2 |
| ------------------- | -------: | -----: | -----: |
| Exact agreement     |   48.33% | 76.67% | 76.67% |
| Within one point    |   88.33% |    95% |    95% |
| Mean Absolute Error |     0.70 |  0.367 |  0.367 |

V3 was evaluated on the first 30 answers before the Gemini free-tier quota was exhausted.

On the same 30 answers:

| Metric              |     V1 |     V3 |
| ------------------- | -----: | -----: |
| Exact agreement     | 63.33% | 80.00% |
| Within one point    | 90.00% | 90.00% |
| Mean Absolute Error |  0.633 |  0.467 |

See [REPORT.md](REPORT.md) for the complete evaluation, performance measurements, limitations, and deployment recommendation.

## Tech Stack

- TypeScript
- Node.js
- Google Gemini API
- Vitest

## Setup

Requirements:

- Node.js 20 or newer
- Google Gemini API key

Install dependencies:

```bash
npm install
```

Create your environment file:

```bash
cp .env.example .env
```

Add your Gemini API key and model configuration to `.env`.

## Run the Grader

Example:

```bash
npm run grade -- q1 "A hash function converts a key into an index for fast lookup."
```

## Run Tests

```bash
npm test
```

## Run the Evaluation

```bash
npm run eval
```

The evaluation grades the dataset and records accuracy, latency, token usage, and failures.

Note: The complete evaluation requires available Gemini API quota.

## Project Structure

```text
scholera-applied-ai/
├── data/
│   ├── questions.json
│   ├── rubric.md
│   └── answers.jsonl
├── src/
│   ├── grader.ts
│   ├── eval.ts
│   └── model.ts
├── tests/
│   └── grader.test.ts
├── REPORT.md
├── README.md
└── package.json
```

## Recommendation

The grader should initially operate in shadow mode, with human grading remaining authoritative. Further validation on unseen answers and instructor-reviewed disagreements is necessary before autonomous grading.

## Author

Developed as part of the Scholera Applied AI Engineer Intern take-home assignment.
