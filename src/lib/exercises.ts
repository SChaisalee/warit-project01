// Exercise sets: online answer sheets for the multiple-choice questions printed
// in the course books. Pure helpers shared by the admin editor, the student
// sheet and the API routes (no server-only imports here).

export const CHOICE_LABELS = ["ก", "ข", "ค", "ง", "จ", "ฉ"] as const;
export const MIN_CHOICES = 2;
export const MAX_CHOICES = CHOICE_LABELS.length;
export const DEFAULT_CHOICES = 4;
export const MAX_QUESTIONS = 300;
export const MAX_EXPLANATION = 4000;

/** One question as stored in exercise_sets.questions (answer = 0-based index). */
export type ExerciseQuestion = {
  choices: number;
  answer: number | null;
  explanation: string;
};

/** What a student sees before submitting: no answers, no explanations. */
export type PublicQuestion = { choices: number };

export type GradedQuestion = {
  choices: number;
  answer: number;
  chosen: number;
  correct: boolean;
  explanation: string;
};

export function choiceLabel(i: number): string {
  return CHOICE_LABELS[i] ?? String(i + 1);
}

/** Clamp/clean one question coming from the editor (or the DB). */
export function normalizeQuestion(raw: unknown): ExerciseQuestion {
  const q = (raw ?? {}) as Record<string, unknown>;
  const n = Math.round(Number(q.choices));
  const choices = Number.isFinite(n)
    ? Math.min(MAX_CHOICES, Math.max(MIN_CHOICES, n))
    : DEFAULT_CHOICES;
  const a = q.answer;
  const answer =
    typeof a === "number" && Number.isInteger(a) && a >= 0 && a < choices ? a : null;
  const explanation =
    typeof q.explanation === "string" ? q.explanation.slice(0, MAX_EXPLANATION) : "";
  return { choices, answer, explanation };
}

export function normalizeQuestions(raw: unknown): ExerciseQuestion[] {
  if (!Array.isArray(raw)) return [];
  return raw.slice(0, MAX_QUESTIONS).map(normalizeQuestion);
}

/** Question numbers (1-based) that still have no answer key. */
export function missingAnswers(questions: ExerciseQuestion[]): number[] {
  return questions.flatMap((q, i) => (q.answer === null ? [i + 1] : []));
}

/**
 * Parse a pasted answer key like "1ข 2ง 3ก", "1.ข, 2.ง" or "1) ค\n2) ก".
 * Returns question index (0-based) → choice index. Thai choice letters ก–ฉ and
 * the digits 1–6 written after a separator are both accepted as the choice.
 */
export function parseAnswerKey(text: string): Map<number, number> {
  const out = new Map<number, number>();
  const re = /(\d{1,3})\s*[.)\-:=]?\s*([ก-ฉ])/g;
  for (const m of text.matchAll(re)) {
    const q = Number(m[1]) - 1;
    const c = (CHOICE_LABELS as readonly string[]).indexOf(m[2]);
    if (q >= 0 && q < MAX_QUESTIONS && c >= 0) out.set(q, c);
  }
  return out;
}

/** Apply a parsed key: grows the set and the choice count where needed. */
export function applyAnswerKey(
  questions: ExerciseQuestion[],
  key: Map<number, number>
): ExerciseQuestion[] {
  const next = questions.map((q) => ({ ...q }));
  for (const [qi, ci] of key) {
    while (next.length <= qi) {
      next.push({ choices: DEFAULT_CHOICES, answer: null, explanation: "" });
    }
    const q = next[qi];
    if (ci >= q.choices) q.choices = ci + 1;
    q.answer = ci;
  }
  return next;
}

/** Validate a student's answers against the set's shape. */
export function validAnswers(
  questions: { choices: number }[],
  answers: unknown
): answers is number[] {
  return (
    Array.isArray(answers) &&
    answers.length === questions.length &&
    answers.every(
      (a, i) => typeof a === "number" && Number.isInteger(a) && a >= 0 && a < questions[i].choices
    )
  );
}

export function grade(
  questions: ExerciseQuestion[],
  answers: number[]
): { score: number; total: number; graded: GradedQuestion[] } {
  const graded = questions.map((q, i) => ({
    choices: q.choices,
    answer: q.answer ?? -1,
    chosen: answers[i],
    correct: q.answer !== null && answers[i] === q.answer,
    explanation: q.explanation,
  }));
  return {
    score: graded.filter((g) => g.correct).length,
    total: questions.length,
    graded,
  };
}

export function percent(score: number, total: number): number {
  return total > 0 ? Math.round((score / total) * 100) : 0;
}

export const DEFAULT_PASS_PERCENT = 60;
export const MAX_REWARD_COINS = 100000;

/** Did this score reach the pass mark? Exact (no rounding): 6/10 passes 60%. */
export function isPass(score: number, total: number, passPercent: number): boolean {
  return total > 0 && score * 100 >= passPercent * total;
}

/** The fewest correct answers that pass, out of `total`. */
export function passScore(total: number, passPercent: number): number {
  return Math.ceil((passPercent * total) / 100);
}

/**
 * Coins for a passing attempt: a full score earns perfect_coins (never less
 * than pass_coins), any other pass earns pass_coins; a fail earns nothing.
 */
export function passReward(
  score: number,
  total: number,
  set: { pass_percent: number; pass_coins: number; perfect_coins: number }
): { coins: number; perfect: boolean } {
  if (!isPass(score, total, set.pass_percent)) return { coins: 0, perfect: false };
  const perfect = score === total;
  return { coins: perfect ? Math.max(set.perfect_coins, set.pass_coins) : set.pass_coins, perfect };
}

/** Clamp an admin-entered whole number into [min, max]; null if not a number. */
export function clampInt(raw: unknown, min: number, max: number): number | null {
  const n = Math.round(Number(raw));
  if (!Number.isFinite(n)) return null;
  return Math.min(max, Math.max(min, n));
}
