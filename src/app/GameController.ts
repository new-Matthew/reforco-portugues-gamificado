import type {
  AnswerFeedback,
  ArcadeContent,
  ArcadeRoundSummary,
  BonusRoundSummary,
  Course,
  CourseSummary,
  LessonOutcome,
  LessonSession,
  LightningQuestion,
  MapNode,
  PlayerProgress,
  Question,
  ShopItem,
  ShopItemCategory,
  TutorialState,
  UserAnswer,
} from "../core/entities/index";
import type { LevelInfo } from "../core/services/GameEngine";
import { GameEngine } from "../core/services/GameEngine";
import type { TutorialSession } from "../core/services/TutorialSession";
import {
  createCourseFromDraft,
  createLessonNodeFromDraft,
  type AuthoringResult,
  type CourseDraft,
  type LessonDraft,
} from "../core/services/authoring";

export type Screen = "map" | "lesson";
export type ControllerStatus = "loading" | "ready" | "error";

export interface BonusPrompt {
  readonly courseId: string;
  readonly question: LightningQuestion;
  readonly rewardEligible: boolean;
}

export interface ArcadePrompt {
  readonly courseId: string;
  readonly content: ArcadeContent;
  readonly rewardEligible: boolean;
}

export interface ControllerSnapshot {
  readonly status: ControllerStatus;
  readonly error: string | null;
  readonly screen: Screen;
  readonly courses: readonly CourseSummary[];
  readonly activeCourseId: string | null;
  readonly nodes: readonly MapNode[];
  readonly player: PlayerProgress;
  readonly levelInfo: LevelInfo;
  readonly maxLives: number;
  readonly hintXpPenalty: number;
  readonly shopItems: readonly ShopItem[];
  readonly equippedAvatar: ShopItem | null;
  readonly equippedHat: ShopItem | null;
  readonly equippedHeld: ShopItem | null;
  readonly unlockedNodeIds: readonly string[];
  readonly session: LessonSession | null;
  readonly currentQuestion: Question | null;
  readonly feedback: AnswerFeedback | null;
  readonly outcome: LessonOutcome | null;
  readonly nextNode: MapNode | null;
  readonly bonus: BonusPrompt | null;
  readonly arcade: ArcadePrompt | null;
  readonly tutorial: TutorialState;
}

export class GameController {
  private readonly listeners = new Set<() => void>();
  private readonly engine: GameEngine;
  private readonly tutorial: TutorialSession;
  private snapshot: ControllerSnapshot;
  private status: ControllerStatus = "loading";
  private error: string | null = null;
  private screen: Screen = "map";
  private activeCourseId: string | null = null;
  private feedback: AnswerFeedback | null = null;
  private outcome: LessonOutcome | null = null;
  private bonus: BonusPrompt | null = null;
  private arcade: ArcadePrompt | null = null;
  private initPromise: Promise<void> | null = null;

  constructor(engine: GameEngine, tutorial: TutorialSession) {
    this.engine = engine;
    this.tutorial = tutorial;
    this.snapshot = this.build();
  }

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  readonly getSnapshot = (): ControllerSnapshot => this.snapshot;

  init(): Promise<void> {
    if (!this.initPromise) {
      this.initPromise = (async () => {
        try {
          await this.engine.init();
          await this.tutorial.init();
          const courses = this.engine.listCourses();
          this.activeCourseId = courses[0]?.id ?? null;
          this.status = "ready";
        } catch (error: unknown) {
          this.status = "error";
          this.error = toMessage(error);
        }
        this.emit();
      })();
    }
    return this.initPromise;
  }

  selectCourse(courseId: string): void {
    if (this.engine.getSession()?.status === "active") {
      this.engine.abandonLesson();
    }
    this.activeCourseId = courseId;
    this.screen = "map";
    this.feedback = null;
    this.outcome = null;
    this.bonus = null;
    this.arcade = null;
    this.emit();
  }

  createCourse(draft: CourseDraft): AuthoringResult<Course> {
    const result = createCourseFromDraft(
      draft,
      this.engine.listCourses().map((course) => course.id),
    );
    if (!result.ok) return result;

    try {
      if (this.engine.getSession()?.status === "active") {
        this.engine.abandonLesson();
      }
      this.engine.upsertCourse(result.value);
      this.activeCourseId = result.value.id;
      this.screen = "map";
      this.feedback = null;
      this.outcome = null;
      this.error = null;
    } catch (error: unknown) {
      const message = toMessage(error);
      this.error = message;
      this.emit();
      return { ok: false, issues: [{ field: "course", message }] };
    }
    this.emit();
    return result;
  }

  publishLesson(draft: LessonDraft): AuthoringResult<MapNode> {
    if (!this.activeCourseId) {
      return {
        ok: false,
        issues: [
          {
            field: "course",
            message: "Selecione ou crie uma trilha antes de publicar.",
          },
        ],
      };
    }

    try {
      const course = this.engine.getCourse(this.activeCourseId);
      const result = createLessonNodeFromDraft(draft, course);
      if (!result.ok) return result;

      this.engine.upsertCourse({
        ...course,
        nodes: [...course.nodes, result.value],
      });
      this.error = null;
      this.emit();
      return result;
    } catch (error: unknown) {
      const message = toMessage(error);
      this.error = message;
      this.emit();
      return { ok: false, issues: [{ field: "publish", message }] };
    }
  }

  startNode(nodeId: string): void {
    if (!this.activeCourseId) return;
    try {
      this.engine.startLesson(this.activeCourseId, nodeId);
      this.screen = "lesson";
      this.feedback = null;
      this.outcome = null;
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  answer(answer: UserAnswer): void {
    try {
      const feedback = this.engine.answerCurrentQuestion(answer);
      this.feedback = feedback;
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  useHint(): void {
    try {
      this.engine.useHint();
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  advance(): void {
    try {
      const outcome = this.engine.advance();
      this.feedback = null;
      if (outcome) this.outcome = outcome;
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  retry(): void {
    const session = this.engine.getSession();
    if (!session) return;
    this.activeCourseId = session.courseId;
    this.outcome = null;
    this.feedback = null;
    this.startNode(session.nodeId);
  }

  startNextPhase(): void {
    const nextNode = this.snapshot.nextNode;
    if (!nextNode) {
      this.backToMap();
      return;
    }
    this.startNode(nextNode.id);
  }

  restartLesson(): void {
    const session = this.engine.getSession();
    if (!session) return;
    if (session.status === "active") {
      this.engine.abandonLesson();
    }
    this.activeCourseId = session.courseId;
    this.outcome = null;
    this.feedback = null;
    this.startNode(session.nodeId);
  }

  openBonus(courseId: string): void {
    try {
      const question = this.engine.getBonusQuestion(courseId);
      this.bonus = {
        courseId,
        question,
        rewardEligible: !this.engine.isBonusClaimed(courseId),
      };
      this.error = null;
    } catch (error: unknown) {
      this.bonus = null;
      this.error = toMessage(error);
    }
    this.emit();
  }

  closeBonus(): void {
    this.bonus = null;
    this.emit();
  }

  finishBonus(summary: BonusRoundSummary): void {
    try {
      this.engine.claimBonusRound(summary);
      this.bonus = null;
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  openArcade(courseId: string): void {
    try {
      const content = this.engine.getArcadeContent(courseId);
      this.arcade = {
        courseId,
        content,
        rewardEligible: !this.engine.isArcadeClaimed(courseId),
      };
      this.error = null;
    } catch (error: unknown) {
      this.arcade = null;
      this.error = toMessage(error);
    }
    this.emit();
  }

  closeArcade(): void {
    this.arcade = null;
    this.emit();
  }

  finishArcade(summary: ArcadeRoundSummary): void {
    try {
      this.engine.claimArcadeRound(summary);
      this.arcade = null;
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  purchaseItem(itemId: string): void {
    try {
      this.engine.purchaseItem(itemId);
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  equipItem(itemId: string): void {
    try {
      this.engine.equipItem(itemId);
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  unequipItem(category: ShopItemCategory): void {
    try {
      this.engine.unequipItem(category);
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  toggleRoomItem(itemId: string): void {
    try {
      this.engine.toggleRoomItem(itemId);
      this.error = null;
    } catch (error: unknown) {
      this.error = toMessage(error);
    }
    this.emit();
  }

  backToMap(): void {
    const session = this.engine.getSession();
    if (session?.status === "active") {
      this.engine.abandonLesson();
    }
    this.screen = "map";
    this.feedback = null;
    this.outcome = null;
    this.bonus = null;
    this.arcade = null;
    this.emit();
  }

  resetProgress(): void {
    this.engine.resetProgress();
    this.screen = "map";
    this.feedback = null;
    this.outcome = null;
    this.bonus = null;
    this.arcade = null;
    this.emit();
  }

  dismissError(): void {
    this.error = null;
    this.emit();
  }

  advanceTutorial(): void {
    this.tutorial.advance();
    this.emit();
  }

  skipTutorial(): void {
    this.tutorial.skip();
    this.emit();
  }

  reopenTutorial(): void {
    this.tutorial.reopen();
    this.emit();
  }

  private build(): ControllerSnapshot {
    const courses = this.status === "loading" ? [] : this.engine.listCourses();
    let nodes: readonly MapNode[] = [];
    if (this.activeCourseId) {
      try {
        nodes = this.engine.getCourse(this.activeCourseId).nodes;
      } catch {
        nodes = [];
      }
    }

    const unlockedNodeIds = this.activeCourseId
      ? this.engine.getUnlockedNodeIds(this.activeCourseId)
      : [];

    return {
      status: this.status,
      error: this.error,
      screen: this.screen,
      courses,
      activeCourseId: this.activeCourseId,
      nodes,
      player: this.engine.getPlayer(),
      levelInfo: this.engine.getLevelInfo(),
      maxLives: this.engine.getConfig().maxLives,
      hintXpPenalty: this.engine.getConfig().hintXpPenalty,
      shopItems: this.engine.getShopCatalog(),
      equippedAvatar: this.engine.getEquippedItem("avatar"),
      equippedHat: this.engine.getEquippedItem("hat"),
      equippedHeld: this.engine.getEquippedItem("grimorio"),
      unlockedNodeIds,
      session: this.engine.getSession(),
      currentQuestion: this.engine.getCurrentQuestion(),
      feedback: this.feedback,
      outcome: this.outcome,
      nextNode: this.resolveNextNode(nodes, unlockedNodeIds),
      bonus: this.bonus,
      arcade: this.arcade,
      tutorial: this.tutorial.getState(),
    };
  }

  private resolveNextNode(
    nodes: readonly MapNode[],
    unlockedNodeIds: readonly string[],
  ): MapNode | null {
    const outcome = this.outcome;
    if (!outcome?.passed) return null;

    const currentIndex = nodes.findIndex((node) => node.id === outcome.nodeId);
    if (currentIndex < 0) return null;

    const nextNode = nodes[currentIndex + 1] ?? null;
    return nextNode && unlockedNodeIds.includes(nextNode.id) ? nextNode : null;
  }

  private emit(): void {
    this.snapshot = this.build();
    for (const listener of [...this.listeners]) {
      listener();
    }
  }
}

function toMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
