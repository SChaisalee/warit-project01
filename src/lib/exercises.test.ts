import { describe, expect, it } from "vitest";
import {
  applyAnswerKey,
  clampInt,
  isPass,
  passReward,
  passScore,
  grade,
  missingAnswers,
  normalizeQuestions,
  parseAnswerKey,
  validAnswers,
} from "./exercises";

describe("parseAnswerKey", () => {
  it("reads number + Thai letter pairs in many styles", () => {
    const key = parseAnswerKey("1ข 2ง 3ก\n4.ค, 5) ข 6 - ก 10:จ");
    expect([...key]).toEqual([
      [0, 1],
      [1, 3],
      [2, 0],
      [3, 2],
      [4, 1],
      [5, 0],
      [9, 4],
    ]);
  });

  it("ignores junk and question 0", () => {
    expect(parseAnswerKey("hello 0ก x").size).toBe(0);
  });
});

describe("applyAnswerKey", () => {
  it("grows the set and the choice count", () => {
    const qs = applyAnswerKey([], parseAnswerKey("1ข 3จ"));
    expect(qs).toHaveLength(3);
    expect(qs[0]).toMatchObject({ choices: 4, answer: 1 });
    expect(qs[1]).toMatchObject({ choices: 4, answer: null });
    expect(qs[2]).toMatchObject({ choices: 5, answer: 4 });
  });
});

describe("normalizeQuestions", () => {
  it("clamps choices and drops out-of-range answers", () => {
    const qs = normalizeQuestions([
      { choices: 9, answer: 5, explanation: "x" },
      { choices: 1, answer: 3 },
      "bad",
    ]);
    expect(qs[0]).toEqual({ choices: 6, answer: 5, explanation: "x" });
    expect(qs[1]).toEqual({ choices: 2, answer: null, explanation: "" });
    expect(qs[2]).toEqual({ choices: 4, answer: null, explanation: "" });
    expect(missingAnswers(qs)).toEqual([2, 3]);
  });
});

describe("validAnswers + grade", () => {
  const qs = normalizeQuestions([
    { choices: 4, answer: 1 },
    { choices: 5, answer: 4 },
    { choices: 4, answer: 0 },
  ]);

  it("rejects missing, extra or out-of-range answers", () => {
    expect(validAnswers(qs, [1, 4])).toBe(false);
    expect(validAnswers(qs, [1, 4, 0, 1])).toBe(false);
    expect(validAnswers(qs, [1, 5, 0])).toBe(false);
    expect(validAnswers(qs, [1, null, 0])).toBe(false);
    expect(validAnswers(qs, [1, 4, 0])).toBe(true);
  });

  it("counts correct answers", () => {
    const r = grade(qs, [1, 3, 0]);
    expect(r.score).toBe(2);
    expect(r.total).toBe(3);
    expect(r.graded.map((g) => g.correct)).toEqual([true, false, true]);
  });
});

describe("pass mark and rewards", () => {
  const set = { pass_percent: 60, pass_coins: 10, perfect_coins: 20 };

  it("passes exactly at the mark, without rounding", () => {
    expect(isPass(6, 10, 60)).toBe(true);
    expect(isPass(5, 10, 60)).toBe(false);
    expect(isPass(2, 3, 67)).toBe(false); // 66.7% < 67%
    expect(isPass(0, 0, 1)).toBe(false);
  });

  it("finds the fewest correct answers that pass", () => {
    expect(passScore(10, 60)).toBe(6);
    expect(passScore(3, 67)).toBe(3);
    expect(passScore(7, 50)).toBe(4);
  });

  it("gives pass coins, perfect coins for a full score, nothing for a fail", () => {
    expect(passReward(5, 10, set)).toEqual({ coins: 0, perfect: false });
    expect(passReward(7, 10, set)).toEqual({ coins: 10, perfect: false });
    expect(passReward(10, 10, set)).toEqual({ coins: 20, perfect: true });
  });

  it("never pays less for a full score than for a pass", () => {
    expect(passReward(10, 10, { pass_percent: 60, pass_coins: 15, perfect_coins: 0 }).coins).toBe(15);
  });

  it("clamps admin numbers", () => {
    expect(clampInt("150", 1, 100)).toBe(100);
    expect(clampInt(-3, 0, 10)).toBe(0);
    expect(clampInt("abc", 0, 10)).toBe(null);
    expect(clampInt("7.6", 0, 10)).toBe(8);
  });
});
