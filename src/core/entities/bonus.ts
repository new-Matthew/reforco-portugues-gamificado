import type { Choice } from "./content";

export interface LightningQuestion {
  readonly id: string;
  readonly prompt: string;
  readonly choices: readonly Choice[];
  readonly correctChoiceId: string;
  readonly explanation?: string;
  readonly dicaCearense?: string;
}

export type BonusStatus = "playing" | "question" | "finished";

export interface BonusGameState {
  readonly status: BonusStatus;
  readonly speedLevel: number;
  readonly speedMultiplier: number;
  readonly speedMaxLevel: number;
  readonly rewardEligible: boolean;
  readonly lane: number;
  readonly laneCount: number;
  readonly dodges: number;
  readonly standardDodges: number;
  readonly standardCoins: number;
  readonly boostDodges: number;
  readonly boostCoins: number;
  readonly lightningBonus: number;
  readonly lightningCorrect: boolean | null;
  readonly hits: number;
  readonly maxHits: number;
  readonly boostActive: boolean;
  readonly boostMultiplier: number;
  readonly boostRemainingMs: number;
  readonly roundRemainingMs: number;
  readonly standardCoinCap: number;
  readonly totalCoins: number;
}

export interface BonusRoundSummary {
  readonly courseId: string;
  readonly questionId: string;
  readonly rewardEligible: boolean;
  readonly standardDodges: number;
  readonly standardCoins: number;
  readonly boostDodges: number;
  readonly boostCoins: number;
  readonly lightningBonus: number;
  readonly lightningCorrect: boolean | null;
  readonly dodges: number;
  readonly hits: number;
  readonly totalCoins: number;
  readonly finishedAt: number;
}
