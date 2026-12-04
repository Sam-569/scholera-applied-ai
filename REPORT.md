# Should We Turn On the AI Grader?

## Executive Summary

The AI grader improved substantially over the starter implementation, but it is not yet reliable enough for fully automated grading. I recommend deploying it in **shadow mode**, with human grading remaining authoritative until further validation.

## 1. Baseline

The original grader was evaluated on 60 student answers.

| Metric | Original grader |
|---|---:|
| Exact agreement | 48.33% (29/60) |
| Agreement within one point | 88.33% |
| Mean Absolute Error (MAE) | 0.70 |
| Mean signed error | +0.30 |

The original implementation used a short rubric summary and extracted the first digit from the model response, which could produce incorrect scores.

## 2. Improvements

The grader was improved through three iterations:

- **V1:** Introduced the full professor rubric, structured scoring instructions, partial-credit guidance, and more reliable score extraction.
- **V2:** Added stronger instructions for handling untrusted student answers and rubric adherence.
- **V3:** Added question-specific score-boundary guidance to improve consistency when distinguishing partial credit from zero and between adjacent score levels.

Automated tests cover plain-text and JSON responses, Markdown code fences, malformed JSON, and invalid scores. All 7 tests pass.

## 3. Evaluation Results

| Metric | Original | V1 | V2 |
|---|---:|---:|---:|
| Exact agreement | 48.33% | 76.67% | 76.67% |
| Within one point | 88.33% | 95% | 95% |
| MAE | 0.70 | 0.367 | 0.367 |

V2 produced no accuracy improvement over V1 while increasing token usage by approximately 38.7%. This demonstrated that additional prompt complexity does not necessarily improve grading quality.

V3 was partially evaluated because the Gemini free-tier daily request quota was exhausted after 30 of 60 answers.

On the same 30 answers:

| Metric | V1 | V3 |
|---|---:|---:|
| Exact agreement | 63.33% | 80.00% |
| Within one point | 90.00% | 90.00% |
| MAE | 0.633 | 0.467 |

V3 improved exact agreement by 16.67 percentage points on this subset. These results are preliminary and should not be interpreted as independent validation because the disagreements informed the V3 prompt changes.

## 4. Cost and Performance

V1 completed all 60 answers with:
- Average latency: 5.05 seconds
- Total tokens: 28,292
- Average tokens per response: 471.53

V2 completed all 60 answers with:
- Average latency: 5.53 seconds
- Total tokens: 39,227

V3 completed 30 answers before quota exhaustion:
- Average latency: 5.10 seconds
- Total tokens: 23,502
- Average tokens per response: 783.4

The evaluation records token usage and latency per response. API pricing and production-scale costs should be verified against the selected model's current pricing before deployment.

## 5. Remaining Risks and Recommendation

The main remaining risks are inconsistent partial-credit decisions, ambiguous professor reference scores, prompt sensitivity, and limited validation on unseen answers.

**Recommendation: Do not enable autonomous grading yet.**

Run the grader in shadow mode alongside human grading. Before enabling automated grading, validate it on a fresh labelled dataset, review disagreements with instructors, establish acceptable error thresholds, and monitor cost and latency.

The project does not implement a production grading dashboard, instructor review workflow, or large-scale deployment infrastructure. These remain future work.
