import type {
  BonusGameState,
  BonusRoundSummary,
  BonusStatus,
  LightningQuestion,
} from "../entities/bonus";
import type { Course } from "../entities/content";
import type { Clock } from "../ports/system";

export const BONUS_LANE_COUNT = 3;
export const BONUS_STANDARD_COIN_CAP = 10;
export const BONUS_LIGHTNING_BONUS = 20;
export const BONUS_BOOST_MULTIPLIER = 3;
export const BONUS_BOOST_DURATION_MS = 30_000;
export const BONUS_ROUND_DURATION_MS = 60_000;
export const BONUS_MAX_HITS = 3;
export const BONUS_QUESTION_AFTER_DODGES = 5;
export const BONUS_SPEED_LEVEL_DURATION_MS = 10_000;
export const BONUS_SPEED_MULTIPLIERS = [1, 1.5, 2, 2.5, 3] as const;
export const BONUS_MAX_SPEED_LEVEL = BONUS_SPEED_MULTIPLIERS.length;

const systemClock: Clock = { now: () => Date.now() };

export interface BonusGameOptions {
  readonly clock?: Clock;
  readonly roundDurationMs?: number;
  readonly boostDurationMs?: number;
  readonly questionAfterDodges?: number;
  readonly maxHits?: number;
  readonly speedLevelDurationMs?: number;
  readonly rewardEligible?: boolean;
}

export class BonusGame {
  private readonly clock: Clock;
  private readonly courseId: string;
  private readonly question: LightningQuestion;
  private readonly roundDurationMs: number;
  private readonly boostDurationMs: number;
  private readonly questionAfterDodges: number;
  private readonly maxHits: number;
  private readonly speedLevelDurationMs: number;
  private readonly rewardEligible: boolean;

  private status: BonusStatus = "playing";
  private lane = Math.floor(BONUS_LANE_COUNT / 2);
  private dodges = 0;
  private standardDodges = 0;
  private standardCoins = 0;
  private boostDodges = 0;
  private boostCoins = 0;
  private lightningBonus = 0;
  private lightningCorrect: boolean | null = null;
  private hits = 0;
  private roundEndsAt = 0;
  private boostEndsAt = 0;
  private questionOpenedAt: number | null = null;
  private finishedAt: number | null = null;

  constructor(
    courseId: string,
    question: LightningQuestion,
    options: BonusGameOptions = {},
  ) {
    this.courseId = courseId;
    this.question = question;
    this.clock = options.clock ?? systemClock;
    this.roundDurationMs = options.roundDurationMs ?? BONUS_ROUND_DURATION_MS;
    this.boostDurationMs = options.boostDurationMs ?? BONUS_BOOST_DURATION_MS;
    this.questionAfterDodges =
      options.questionAfterDodges ?? BONUS_QUESTION_AFTER_DODGES;
    this.maxHits = options.maxHits ?? BONUS_MAX_HITS;
    this.speedLevelDurationMs =
      options.speedLevelDurationMs ?? BONUS_SPEED_LEVEL_DURATION_MS;
    this.rewardEligible = options.rewardEligible ?? true;
  }

  start(): BonusGameState {
    const now = this.clock.now();
    this.status = "playing";
    this.lane = Math.floor(BONUS_LANE_COUNT / 2);
    this.dodges = 0;
    this.standardDodges = 0;
    this.standardCoins = 0;
    this.boostDodges = 0;
    this.boostCoins = 0;
    this.lightningBonus = 0;
    this.lightningCorrect = null;
    this.hits = 0;
    this.roundEndsAt = now + this.roundDurationMs;
    this.boostEndsAt = 0;
    this.questionOpenedAt = null;
    this.finishedAt = null;
    return this.getState();
  }

  getCourseId(): string {
    return this.courseId;
  }

  getQuestion(): LightningQuestion {
    return this.question;
  }

  getState(): BonusGameState {
    const now = this.clock.now();
    const boostActive = this.status !== "finished" && this.boostEndsAt > now;
    const speedLevel = this.speedLevelAt(now);
    return {
      status: this.status,
      speedLevel,
      speedMultiplier: BONUS_SPEED_MULTIPLIERS[speedLevel - 1] ?? 1,
      speedMaxLevel: BONUS_MAX_SPEED_LEVEL,
      rewardEligible: this.rewardEligible,
      lane: this.lane,
      laneCount: BONUS_LANE_COUNT,
      dodges: this.dodges,
      standardDodges: this.standardDodges,
      standardCoins: this.standardCoins,
      boostDodges: this.boostDodges,
      boostCoins: this.boostCoins,
      lightningBonus: this.lightningBonus,
      lightningCorrect: this.lightningCorrect,
      hits: this.hits,
      maxHits: this.maxHits,
      boostActive,
      boostMultiplier: BONUS_BOOST_MULTIPLIER,
      boostRemainingMs: boostActive ? Math.max(0, this.boostEndsAt - now) : 0,
      roundRemainingMs:
        this.status === "finished"
          ? 0
          : this.status === "question" && this.questionOpenedAt !== null
            ? Math.max(0, this.roundEndsAt - this.questionOpenedAt)
            : Math.max(0, this.roundEndsAt - now),
      standardCoinCap: BONUS_STANDARD_COIN_CAP,
      totalCoins: this.totalCoins(),
    };
  }

  getSummary(): BonusRoundSummary {
    return this.buildSummary(this.finishedAt ?? this.clock.now());
  }

  moveTo(lane: number): BonusGameState {
    if (this.status !== "playing") return this.getState();
    const next = Math.min(
      BONUS_LANE_COUNT - 1,
      Math.max(0, Math.trunc(lane)),
    );
    this.lane = next;
    return this.getState();
  }

  moveLeft(): BonusGameState {
    return this.moveTo(this.lane - 1);
  }

  moveRight(): BonusGameState {
    return this.moveTo(this.lane + 1);
  }

  tick(): BonusGameState {
    const now = this.clock.now();
    if (this.status === "playing" && now >= this.roundEndsAt) {
      this.finish();
    }
    return this.getState();
  }

  recordDodge(): BonusGameState {
    const now = this.clock.now();
    if (this.status !== "playing") return this.getState();
    if (now >= this.roundEndsAt) {
      this.finish();
      return this.getState();
    }

    this.dodges += 1;
    if (this.boostEndsAt > now) {
      this.boostDodges += 1;
      this.boostCoins += BONUS_BOOST_MULTIPLIER;
    } else {
      this.standardDodges += 1;
      if (this.standardCoins < BONUS_STANDARD_COIN_CAP) {
        this.standardCoins += 1;
      }
    }

    if (
      this.lightningCorrect === null &&
      this.dodges >= this.questionAfterDodges
    ) {
      this.status = "question";
      this.questionOpenedAt = now;
    }

    return this.getState();
  }

  recordHit(): BonusGameState {
    const now = this.clock.now();
    if (this.status !== "playing") return this.getState();
    if (now >= this.roundEndsAt) {
      this.finish();
      return this.getState();
    }

    this.hits += 1;
    if (this.hits >= this.maxHits) {
      this.finish();
    }
    return this.getState();
  }

  answerLightning(choiceId: string): BonusGameState {
    if (this.status !== "question") return this.getState();

    const now = this.clock.now();
    if (this.questionOpenedAt !== null) {
      const pausedMs = Math.max(0, now - this.questionOpenedAt);
      this.roundEndsAt += pausedMs;
      this.questionOpenedAt = null;
    }

    this.lightningCorrect = choiceId === this.question.correctChoiceId;
    if (this.lightningCorrect) {
      this.lightningBonus = BONUS_LIGHTNING_BONUS;
      this.boostEndsAt = now + this.boostDurationMs;
    }
    this.status = "playing";
    return this.getState();
  }

  finish(): BonusRoundSummary {
    if (this.status !== "finished") {
      this.status = "finished";
      this.finishedAt = this.clock.now();
    }
    return this.getSummary();
  }

  private totalCoins(): number {
    return this.standardCoins + this.boostCoins + this.lightningBonus;
  }

  private speedLevelAt(now: number): number {
    const reference =
      this.status === "question" && this.questionOpenedAt !== null
        ? this.questionOpenedAt
        : this.status === "finished"
          ? this.finishedAt ?? now
          : now;
    const remaining =
      this.status === "question" && this.questionOpenedAt !== null
        ? Math.max(0, this.roundEndsAt - this.questionOpenedAt)
        : Math.max(0, this.roundEndsAt - reference);
    const elapsedMs = Math.max(
      0,
      Math.min(this.roundDurationMs, this.roundDurationMs - remaining),
    );
    const level = Math.floor(elapsedMs / this.speedLevelDurationMs) + 1;
    return Math.min(BONUS_MAX_SPEED_LEVEL, Math.max(1, level));
  }

  private buildSummary(finishedAt: number): BonusRoundSummary {
    return {
      courseId: this.courseId,
      questionId: this.question.id,
      rewardEligible: this.rewardEligible,
      standardDodges: this.standardDodges,
      standardCoins: this.standardCoins,
      boostDodges: this.boostDodges,
      boostCoins: this.boostCoins,
      lightningBonus: this.lightningBonus,
      lightningCorrect: this.lightningCorrect,
      dodges: this.dodges,
      hits: this.hits,
      totalCoins: this.totalCoins(),
      finishedAt,
    };
  }
}

export function selectLightningQuestion(
  course: Course,
): LightningQuestion | null {
  for (
    let nodeIndex = course.nodes.length - 1;
    nodeIndex >= 0;
    nodeIndex -= 1
  ) {
    const questions = course.nodes[nodeIndex]?.lesson.questions ?? [];
    for (
      let questionIndex = questions.length - 1;
      questionIndex >= 0;
      questionIndex -= 1
    ) {
      const question = questions[questionIndex];
      if (question?.type === "single-choice") {
        return {
          id: question.id,
          prompt: question.prompt.replace(/^\[[^\]]+\]\s*/, ""),
          choices: question.choices,
          correctChoiceId: question.correctChoiceId,
          explanation: question.explanation,
          dicaCearense: question.dicaCearense,
        };
      }
    }
  }
  return null;
}
