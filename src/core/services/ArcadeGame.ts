import type {
  ArcadeContent,
  ArcadeFeedback,
  ArcadeGameState,
  ArcadePhrase,
  ArcadeRoundSummary,
  ArcadeStatus,
  ArcadeTargetState,
} from "../entities/arcade";
import type { Clock, RandomProvider } from "../ports/system";

export const ARCADE_LANE_COUNT = 3;
export const ARCADE_MAX_LIVES = 3;
export const ARCADE_ROUND_DURATION_MS = 90_000;
export const ARCADE_PHRASE_LIMIT = 10;
export const ARCADE_COINS_PER_CORRECT = 2;
// Pista longa o bastante para ler a frase inteira antes da linha de captura.
export const ARCADE_TARGET_FALL_MS = 7_500;
export const ARCADE_CATCH_PROGRESS = 0.84;
export const ARCADE_SPEED_UP_EVERY_CORRECT = 2;
export const ARCADE_SPEED_LEVEL_DURATION_MS = 20_000;
// Escalada curta e gradual: mesmo no topo ainda sobra tempo de leitura.
export const ARCADE_SPEED_MULTIPLIERS = [1, 1.1, 1.2, 1.3, 1.4] as const;
export const ARCADE_MAX_SPEED_LEVEL = ARCADE_SPEED_MULTIPLIERS.length;

const systemClock: Clock = { now: () => Date.now() };
const systemRandom: RandomProvider = { next: () => Math.random() };

export interface ArcadeGameOptions {
  readonly clock?: Clock;
  readonly random?: RandomProvider;
  readonly roundDurationMs?: number;
  readonly maxLives?: number;
  readonly phraseLimit?: number;
  readonly rewardEligible?: boolean;
  readonly phrases?: readonly ArcadePhrase[];
}

export class ArcadeGame {
  private readonly clock: Clock;
  private readonly random: RandomProvider;
  private readonly courseIdValue: string;
  private readonly allPhrases: readonly ArcadePhrase[];
  private readonly roundDurationMs: number;
  private readonly maxLives: number;
  private readonly phraseLimit: number;
  private readonly rewardEligible: boolean;

  private status: ArcadeStatus = "playing";
  private lane = Math.floor(ARCADE_LANE_COUNT / 2);
  private lives: number;
  private combo = 0;
  private bestCombo = 0;
  private correctCount = 0;
  private wrongCount = 0;
  private totalCoins = 0;
  private phraseIndex = 0;
  private phrases: readonly ArcadePhrase[] = [];
  private targets: readonly ArcadeTargetState[] = [];
  private feedback: ArcadeFeedback | null = null;
  private roundEndsAt = 0;
  private finishedAt: number | null = null;
  private targetSequence = 1;

  constructor(content: ArcadeContent, options: ArcadeGameOptions = {}) {
    const phrases = options.phrases ?? content.phrases;
    if (phrases.length === 0) {
      throw new Error("O arcade precisa de pelo menos uma frase.");
    }
    this.allPhrases = phrases;
    this.courseIdValue = content.courseId;
    this.clock = options.clock ?? systemClock;
    this.random = options.random ?? systemRandom;
    this.roundDurationMs = options.roundDurationMs ?? ARCADE_ROUND_DURATION_MS;
    this.maxLives = options.maxLives ?? ARCADE_MAX_LIVES;
    this.lives = this.maxLives;
    this.phraseLimit = options.phraseLimit ?? ARCADE_PHRASE_LIMIT;
    this.rewardEligible = options.rewardEligible ?? true;
  }

  start(): ArcadeGameState {
    const now = this.clock.now();
    this.status = "playing";
    this.lane = Math.floor(ARCADE_LANE_COUNT / 2);
    this.lives = this.maxLives;
    this.combo = 0;
    this.bestCombo = 0;
    this.correctCount = 0;
    this.wrongCount = 0;
    this.totalCoins = 0;
    this.phraseIndex = 0;
    this.feedback = null;
    this.roundEndsAt = now + this.roundDurationMs;
    this.finishedAt = null;
    this.targetSequence = 1;
    this.phrases = this.selectPhrases();
    this.targets = [];
    this.spawnWave();
    return this.getState();
  }

  getState(): ArcadeGameState {
    const now = this.clock.now();
    const speedLevel = this.speedLevelAt(now);
    return {
      status: this.status,
      phraseIndex: Math.min(this.phraseIndex, this.phraseCount),
      phraseCount: this.phraseCount,
      phrase: this.currentPhrase(),
      lane: this.lane,
      laneCount: ARCADE_LANE_COUNT,
      lives: this.lives,
      maxLives: this.maxLives,
      combo: this.combo,
      bestCombo: this.bestCombo,
      correctCount: this.correctCount,
      wrongCount: this.wrongCount,
      totalCoins: this.totalCoins,
      rewardEligible: this.rewardEligible,
      speedLevel,
      speedMaxLevel: ARCADE_MAX_SPEED_LEVEL,
      speedMultiplier: ARCADE_SPEED_MULTIPLIERS[speedLevel - 1] ?? 1,
      targets: this.targets.map((target) => ({ ...target })),
      feedback: this.feedback,
      roundRemainingMs:
        this.status === "finished"
          ? 0
          : Math.max(0, this.roundEndsAt - now),
    };
  }

  getSummary(): ArcadeRoundSummary {
    return {
      courseId: this.courseIdValue,
      phraseIndex: Math.min(this.phraseIndex, this.phraseCount),
      phraseCount: this.phraseCount,
      correctCount: this.correctCount,
      wrongCount: this.wrongCount,
      bestCombo: this.bestCombo,
      totalCoins: this.totalCoins,
      rewardEligible: this.rewardEligible,
      finishedAt: this.finishedAt ?? this.clock.now(),
    };
  }

  moveTo(lane: number): ArcadeGameState {
    if (this.status !== "playing") return this.getState();
    this.lane = Math.min(
      ARCADE_LANE_COUNT - 1,
      Math.max(0, Math.trunc(lane)),
    );
    return this.getState();
  }

  moveLeft(): ArcadeGameState {
    return this.moveTo(this.lane - 1);
  }

  moveRight(): ArcadeGameState {
    return this.moveTo(this.lane + 1);
  }

  tick(): ArcadeGameState {
    const now = this.clock.now();
    if (this.status === "playing" && now >= this.roundEndsAt) {
      this.finish();
    }
    return this.getState();
  }

  step(dtMs: number): ArcadeGameState {
    const now = this.clock.now();
    if (this.status !== "playing") return this.getState();
    if (now >= this.roundEndsAt) {
      this.finish();
      return this.getState();
    }

    const multiplier =
      ARCADE_SPEED_MULTIPLIERS[this.speedLevelAt(now) - 1] ?? 1;
    const delta = (Math.max(0, dtMs) / ARCADE_TARGET_FALL_MS) * multiplier;
    const advanced = this.targets.map((target) => ({
      ...target,
      progress: target.progress + delta,
    }));
    const reached = advanced.filter(
      (target) => target.progress >= ARCADE_CATCH_PROGRESS,
    );
    this.targets = advanced.filter(
      (target) => target.progress < ARCADE_CATCH_PROGRESS,
    );

    if (reached.length > 0) {
      const caught = reached.find((target) => target.lane === this.lane);
      if (caught) {
        this.resolveCatch(caught.optionId);
      }
    }

    if (this.status === "playing" && this.targets.length === 0) {
      this.spawnWave();
    }

    return this.getState();
  }

  finish(): ArcadeRoundSummary {
    if (this.status !== "finished") {
      this.status = "finished";
      this.finishedAt = this.clock.now();
      this.targets = [];
    }
    return this.getSummary();
  }

  private get phraseCount(): number {
    return this.phraseList.length;
  }

  private get phraseList(): readonly ArcadePhrase[] {
    return this.phrases.length > 0 ? this.phrases : this.allPhrases;
  }

  private currentPhrase(): ArcadePhrase {
    const list = this.phraseList;
    const index = Math.min(this.phraseIndex, list.length - 1);
    return list[Math.max(0, index)]!;
  }

  private selectPhrases(): readonly ArcadePhrase[] {
    const shuffled = shuffle(this.allPhrases, this.random);
    const limit = Math.max(1, Math.min(this.phraseLimit, shuffled.length));
    return shuffled.slice(0, limit);
  }

  private spawnWave(): void {
    const phrase = this.currentPhrase();
    const correct = phrase.options.find(
      (option) => option.id === phrase.correctOptionId,
    );
    if (!correct) {
      this.finish();
      return;
    }

    const distractors = shuffle(
      phrase.options.filter((option) => option.id !== phrase.correctOptionId),
      this.random,
    ).slice(0, Math.max(0, ARCADE_LANE_COUNT - 1));
    const wave = shuffle([correct, ...distractors], this.random);

    this.targets = wave.map((option, index) => ({
      id: `t${this.targetSequence++}`,
      optionId: option.id,
      label: option.label,
      lane: index,
      progress: 0,
    }));
  }

  private resolveCatch(optionId: string): void {
    const phrase = this.currentPhrase();
    const correct = optionId === phrase.correctOptionId;
    this.targets = [];

    if (correct) {
      this.correctCount += 1;
      this.combo += 1;
      this.bestCombo = Math.max(this.bestCombo, this.combo);
      this.totalCoins += ARCADE_COINS_PER_CORRECT;
      this.feedback = {
        correct: true,
        relation: phrase.relation,
        explanation: phrase.explanation,
      };

      if (this.phraseIndex + 1 >= this.phraseCount) {
        this.phraseIndex = this.phraseCount;
        this.finish();
      } else {
        this.phraseIndex += 1;
      }
      return;
    }

    this.wrongCount += 1;
    this.combo = 0;
    this.lives = Math.max(0, this.lives - 1);
    this.feedback = {
      correct: false,
      relation: phrase.relation,
      explanation: phrase.explanation,
    };
    if (this.lives === 0) {
      this.finish();
    }
  }

  private speedLevelAt(now: number): number {
    const reference =
      this.status === "finished" ? this.finishedAt ?? now : now;
    const remaining =
      this.status === "finished"
        ? 0
        : Math.max(0, this.roundEndsAt - reference);
    const elapsedMs = Math.max(
      0,
      Math.min(this.roundDurationMs, this.roundDurationMs - remaining),
    );
    const timeLevel =
      Math.floor(elapsedMs / ARCADE_SPEED_LEVEL_DURATION_MS) + 1;
    const correctLevel =
      Math.floor(this.correctCount / ARCADE_SPEED_UP_EVERY_CORRECT) + 1;
    return Math.min(
      ARCADE_MAX_SPEED_LEVEL,
      Math.max(1, Math.max(timeLevel, correctLevel)),
    );
  }
}

export function laneFromPointer(ratio: number, laneCount: number): number {
  if (laneCount <= 1) return 0;
  const clamped = Math.min(1, Math.max(0, ratio));
  return Math.min(laneCount - 1, Math.floor(clamped * laneCount));
}

function shuffle<T>(items: readonly T[], random: RandomProvider): T[] {
  const result = [...items];
  for (let index = result.length - 1; index > 0; index -= 1) {
    const next = Math.floor(random.next() * (index + 1));
    const swapIndex = Math.min(index, Math.max(0, next));
    const current = result[index]!;
    result[index] = result[swapIndex]!;
    result[swapIndex] = current;
  }
  return result;
}
