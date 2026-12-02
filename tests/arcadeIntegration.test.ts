import { describe, expect, it } from "vitest";
import { GameController } from "../src/app/GameController";
import type { ArcadeRoundSummary } from "../src/core/entities/arcade";
import type { BonusRoundSummary } from "../src/core/entities/bonus";
import type { ContentCatalog } from "../src/core/entities/content";
import {
  ArcadeLockedError,
  ArcadeUnavailableError,
} from "../src/core/errors";
import { GameEngine } from "../src/core/services/GameEngine";
import { TutorialSession } from "../src/core/services/TutorialSession";
import { PUNCTUATION_ARCADE_COURSE_ID } from "../src/content/arcade/punctuationArcade";
import {
  buildCatalog,
  FixedClock,
  InMemoryProgressStore,
  SequenceRandom,
  StaticRepository,
} from "./support/fixtures";

function buildArcadeCatalog(): ContentCatalog {
  const base = buildCatalog();
  const course = base.courses[0]!;
  return {
    courses: [{ ...course, id: PUNCTUATION_ARCADE_COURSE_ID }],
  };
}

function createEngine(catalog: ContentCatalog = buildArcadeCatalog()): {
  engine: GameEngine;
  store: InMemoryProgressStore;
  clock: FixedClock;
} {
  const store = new InMemoryProgressStore();
  const clock = new FixedClock(1_000);
  const engine = new GameEngine({
    repository: new StaticRepository(catalog),
    progressStore: store,
    clock,
    random: new SequenceRandom(),
    config: { maxLives: 3 },
  });
  return { engine, store, clock };
}

function completeTrail(engine: GameEngine, courseId: string): void {
  engine.startLesson(courseId, "n1");
  engine.answerCurrentQuestion({ choiceIds: ["a"] });
  engine.advance();
  engine.answerCurrentQuestion({ text: "amar" });
  engine.advance();

  engine.startLesson(courseId, "n2");
  engine.answerCurrentQuestion({ choiceIds: ["a"] });
  engine.advance();
}

function summaryWith(
  overrides: Partial<ArcadeRoundSummary> = {},
): ArcadeRoundSummary {
  return {
    courseId: PUNCTUATION_ARCADE_COURSE_ID,
    phraseIndex: 10,
    phraseCount: 10,
    correctCount: 7,
    wrongCount: 1,
    bestCombo: 5,
    totalCoins: 14,
    rewardEligible: true,
    finishedAt: 2_000,
    ...overrides,
  };
}

function bonusSummaryWith(
  overrides: Partial<BonusRoundSummary> = {},
): BonusRoundSummary {
  return {
    courseId: PUNCTUATION_ARCADE_COURSE_ID,
    questionId: "q3",
    rewardEligible: true,
    standardDodges: 1,
    standardCoins: 1,
    boostDodges: 0,
    boostCoins: 0,
    lightningBonus: 0,
    lightningCorrect: false,
    dodges: 1,
    hits: 0,
    totalCoins: 1,
    finishedAt: 2_000,
    ...overrides,
  };
}

function createController(): GameController {
  const engine = new GameEngine({
    repository: new StaticRepository(buildArcadeCatalog()),
    progressStore: new InMemoryProgressStore(),
    clock: new FixedClock(1_000),
    random: new SequenceRandom(),
    config: { maxLives: 3 },
  });
  const tutorial = new TutorialSession(
    {
      loadCompleted: async () => true,
      saveCompleted: async () => {},
    },
    1,
  );
  return new GameController(engine, tutorial);
}

function completeTrailViaController(controller: GameController): void {
  controller.startNode("n1");
  controller.answer({ choiceIds: ["a"] });
  controller.advance();
  controller.answer({ text: "amar" });
  controller.advance();

  controller.startNextPhase();
  controller.answer({ choiceIds: ["a"] });
  controller.advance();
}

describe("Arcade de pontuação e conjunções", () => {
  it("bloqueia o arcade antes de concluir a trilha do 5º ano", async () => {
    const { engine } = createEngine();
    await engine.init();

    expect(engine.isTrailCompleted(PUNCTUATION_ARCADE_COURSE_ID)).toBe(false);
    expect(() => engine.getArcadeContent(PUNCTUATION_ARCADE_COURSE_ID)).toThrow(
      ArcadeLockedError,
    );
    expect(() => engine.createArcadeRound(PUNCTUATION_ARCADE_COURSE_ID)).toThrow(
      ArcadeLockedError,
    );
    expect(() => engine.claimArcadeRound(summaryWith())).toThrow(
      ArcadeLockedError,
    );
  });

  it("libera o arcade ao concluir todas as fases da trilha", async () => {
    const { engine } = createEngine();
    await engine.init();
    completeTrail(engine, PUNCTUATION_ARCADE_COURSE_ID);

    expect(engine.isTrailCompleted(PUNCTUATION_ARCADE_COURSE_ID)).toBe(true);

    const content = engine.getArcadeContent(PUNCTUATION_ARCADE_COURSE_ID);
    expect(content.courseId).toBe(PUNCTUATION_ARCADE_COURSE_ID);
    expect(content.phrases.length).toBeGreaterThan(0);

    const round = engine.createArcadeRound(PUNCTUATION_ARCADE_COURSE_ID);
    expect(round.getState().rewardEligible).toBe(true);
    expect(engine.isArcadeClaimed(PUNCTUATION_ARCADE_COURSE_ID)).toBe(false);
  });

  it("credita as moedas só na primeira rodada e persiste o resgate", async () => {
    const { engine, store } = createEngine();
    await engine.init();
    completeTrail(engine, PUNCTUATION_ARCADE_COURSE_ID);

    const coinsBefore = engine.getPlayer().coins;
    const first = engine.claimArcadeRound(summaryWith());
    expect(first.coins).toBe(coinsBefore + 14);
    expect(first.bonusClaimedCourseIds).toContain(PUNCTUATION_ARCADE_COURSE_ID);
    expect(store.saved?.coins).toBe(first.coins);
    expect(store.saved?.bonusClaimedCourseIds).toContain(
      PUNCTUATION_ARCADE_COURSE_ID,
    );

    const second = engine.claimArcadeRound(summaryWith());
    expect(second.coins).toBe(first.coins);

    const reloaded = new GameEngine({
      repository: new StaticRepository(buildArcadeCatalog()),
      progressStore: store,
      clock: new FixedClock(1_000),
      random: new SequenceRandom(),
      config: { maxLives: 3 },
    });
    await reloaded.init();
    expect(reloaded.isArcadeClaimed(PUNCTUATION_ARCADE_COURSE_ID)).toBe(true);
    expect(
      reloaded
        .createArcadeRound(PUNCTUATION_ARCADE_COURSE_ID)
        .getState().rewardEligible,
    ).toBe(false);
  });

  it("não consome o resgate quando a rodada termina sem moedas", async () => {
    const { engine } = createEngine();
    await engine.init();
    completeTrail(engine, PUNCTUATION_ARCADE_COURSE_ID);

    const coinsBefore = engine.getPlayer().coins;
    const player = engine.claimArcadeRound(
      summaryWith({ totalCoins: 0, correctCount: 0 }),
    );

    expect(player.coins).toBe(coinsBefore);
    expect(player.bonusClaimedCourseIds).not.toContain(
      PUNCTUATION_ARCADE_COURSE_ID,
    );
    expect(engine.isArcadeClaimed(PUNCTUATION_ARCADE_COURSE_ID)).toBe(false);
  });

  it("avisa quando a trilha não tem arcade disponível", async () => {
    const { engine } = createEngine(buildCatalog());
    await engine.init();
    completeTrail(engine, "curso-teste");

    expect(() => engine.getArcadeContent("curso-teste")).toThrow(
      ArcadeUnavailableError,
    );
    expect(() => engine.createArcadeRound("curso-teste")).toThrow(
      ArcadeUnavailableError,
    );
  });

  it("reaproveita o resgate do bônus existente para o arcade do 5º ano", async () => {
    const { engine } = createEngine();
    await engine.init();
    completeTrail(engine, PUNCTUATION_ARCADE_COURSE_ID);

    engine.claimBonusRound(bonusSummaryWith());
    expect(engine.isArcadeClaimed(PUNCTUATION_ARCADE_COURSE_ID)).toBe(true);
    expect(
      engine
        .createArcadeRound(PUNCTUATION_ARCADE_COURSE_ID)
        .getState().rewardEligible,
    ).toBe(false);
  });

  it("abre o arcade no controller só depois da trilha e credita ao finalizar", async () => {
    const controller = createController();
    await controller.init();

    controller.openArcade(PUNCTUATION_ARCADE_COURSE_ID);
    expect(controller.getSnapshot().arcade).toBeNull();
    expect(controller.getSnapshot().error).toContain("arcade");

    completeTrailViaController(controller);
    controller.openArcade(PUNCTUATION_ARCADE_COURSE_ID);
    expect(controller.getSnapshot().arcade?.content.title).toContain("Arcade");
    expect(controller.getSnapshot().arcade?.rewardEligible).toBe(true);

    const coinsBefore = controller.getSnapshot().player.coins;
    controller.finishArcade(summaryWith());

    expect(controller.getSnapshot().arcade).toBeNull();
    expect(controller.getSnapshot().player.coins).toBe(coinsBefore + 14);
    expect(
      controller.getSnapshot().player.bonusClaimedCourseIds,
    ).toContain(PUNCTUATION_ARCADE_COURSE_ID);

    controller.openArcade(PUNCTUATION_ARCADE_COURSE_ID);
    expect(controller.getSnapshot().arcade?.rewardEligible).toBe(false);
  });
});
