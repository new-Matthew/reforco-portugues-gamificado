export type ArcadeRelation =
  | "pontuacao"
  | "adicao"
  | "oposicao"
  | "causa"
  | "tempo";

export interface ArcadeOption {
  readonly id: string;
  readonly label: string;
}

export interface ArcadePhrase {
  readonly id: string;
  readonly sentence: string;
  readonly options: readonly ArcadeOption[];
  readonly correctOptionId: string;
  readonly explanation: string;
  readonly relation: ArcadeRelation;
  /** Pergunta reformulada do 5º ano que inspirou esta frase. */
  readonly sourceQuestionId?: string;
}

export interface ArcadeContent {
  readonly courseId: string;
  readonly title: string;
  readonly subtitle: string;
  readonly phrases: readonly ArcadePhrase[];
  /** IDs das perguntas reformuladas do 5º ano usadas como referência. */
  readonly reformulatedQuestionIds?: readonly string[];
}

export type ArcadeStatus = "playing" | "finished";

export interface ArcadeTargetState {
  readonly id: string;
  readonly optionId: string;
  readonly label: string;
  readonly lane: number;
  readonly progress: number;
}

export interface ArcadeFeedback {
  readonly correct: boolean;
  readonly relation: ArcadeRelation;
  readonly explanation: string;
}

export interface ArcadeGameState {
  readonly status: ArcadeStatus;
  readonly phraseIndex: number;
  readonly phraseCount: number;
  readonly phrase: ArcadePhrase;
  readonly lane: number;
  readonly laneCount: number;
  readonly lives: number;
  readonly maxLives: number;
  readonly combo: number;
  readonly bestCombo: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly totalCoins: number;
  readonly rewardEligible: boolean;
  readonly speedLevel: number;
  readonly speedMaxLevel: number;
  readonly speedMultiplier: number;
  readonly targets: readonly ArcadeTargetState[];
  readonly feedback: ArcadeFeedback | null;
  readonly roundRemainingMs: number;
}

export interface ArcadeRoundSummary {
  readonly courseId: string;
  readonly phraseIndex: number;
  readonly phraseCount: number;
  readonly correctCount: number;
  readonly wrongCount: number;
  readonly bestCombo: number;
  readonly totalCoins: number;
  readonly rewardEligible: boolean;
  readonly finishedAt: number;
}
