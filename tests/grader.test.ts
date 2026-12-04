import { describe, expect, it, vi, beforeEach } from "vitest";

// Mock the model call so tests never need a real API key.
const { mockGenerateText } = vi.hoisted(() => ({
  mockGenerateText: vi.fn(),
}));

vi.mock("ai", () => ({
  generateText: mockGenerateText,
}));

const { gradeAnswer } = await import("../src/grader");

const question = {
  id: "q1",
  text: "Why is a hash table lookup usually fast?",
  rubricSummary: "hashing, collisions",
};

describe("gradeAnswer", () => {
  beforeEach(() => {
    mockGenerateText.mockReset();
  });

  it("reads the score from the original plain-text response", async () => {
    mockGenerateText.mockResolvedValue({
      text: "3 - covers hashing but not collisions.",
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBe(3);
  });

  it("reads the score from valid JSON", async () => {
    mockGenerateText.mockResolvedValue({
      text: '{"score": 4, "explanation": "Correct explanation."}',
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBe(4);
  });

  it("reads the score from JSON with an extra closing brace", async () => {
    mockGenerateText.mockResolvedValue({
      text: '{"score": 3, "explanation": "Good answer."}}',
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBe(3);
  });

  it("reads the score from JSON inside Markdown code fences", async () => {
    mockGenerateText.mockResolvedValue({
      text: '```json\n{"score": 2, "explanation": "Partial answer."}\n```',
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBe(2);
  });

  it("rejects scores greater than 4", async () => {
    mockGenerateText.mockResolvedValue({
      text: '{"score": 5, "explanation": "Invalid score."}',
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBeNull();
  });

  it("rejects negative scores", async () => {
    mockGenerateText.mockResolvedValue({
      text: '{"score": -1, "explanation": "Invalid score."}',
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBeNull();
  });

  it("returns null when the response contains no valid score", async () => {
    mockGenerateText.mockResolvedValue({
      text: "I cannot grade this answer.",
    });

    const result = await gradeAnswer(question, "some answer");

    expect(result.score).toBeNull();
  });
});
