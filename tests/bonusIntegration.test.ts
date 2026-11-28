import { describe, expect, it } from "vitest";
import { GameController } from "../src/app/GameController";
import type { BonusRoundSummary } from "../src/core/entities/bonus";
import { BonusLockedError } from "../src/core/errors";
import { GameEngine } from "../src/core/services/GameEngine";
import { TutorialSession } from "../src/core/services/TutorialSession";
import {
  buildCatalog,
  FixedClock,
  InMemoryProgressStore,
  SequenceRandom,
  StaticRepository,
} from "./support/fixtures";

function createEngine(): {
  engine: GameEngine;
  store: InMemoryProgressStore;
  clock: FixedClock;
} {
  const store = new InMemoryProgressStore();
  const clock = new FixedClock(1_000);
  const engine = new GameEngine({
    repository: new StaticRepository(buildCatalog()),
    progressStore: store,
    clock,
    random: new SequenceRandom(),
    config: { maxLives: 3 },
  });
  return { engine, store, clock };
}

function completeTrail(engine: GameEngine): void {
  engine.startLesson("curso-teste", "n1");
  engine.answerCurrentQuestion({ choiceIds: ["a"] });
  engine.advance();
  engine.answerCurrentQuestion({ text: "amar" });
  engine.advance();

  engine.startLesson("curso-teste", "n2");
  engine.answerCurrentQuestion({ choiceIds: ["a"] });
  engine.advance();
}

function createController(): GameController {
  const engine = new GameEngine({
    repository: new StaticRepository(buildCatalog()),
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

function summaryWith(overrides: Partial<BonusRoundSummary> = {}): BonusRoundSummary {
  return {
    courseId: "curso-teste",
    questionId: "q3",
    rewardEligible: true,
    standardDodges: 10,
    standardCoins: 10,
    boostDodges: 2,
    boostCoins: 6,
    lightningBonus: 20,
    lightningCorrect: true,
    dodges: 12,
    hits: 0,
    totalCoins: 36,
    finishedAt: 2_000,
    ...overrides,
  };
}

describe("Bônus de fim de trilha", () => {
  it("bloqueia antes de concluir a trilha e libera depois", async () => {
    const { engine } = createEngine();
    await engine.init();

    expect(engine.isTrailCompleted("curso-teste")).toBe(false);
    expect(() => engine.getBonusQuestion("curso-teste")).toThrow(BonusLockedError);
    expect(() => engine.createBonusRound("curso-teste")).toThrow(BonusLockedError);

    completeTrail(engine);

    expect(engine.isTrailCompleted("curso-teste")).toBe(true);
    expect(engine.getBonusQuestion("curso-teste").id).toBe("q3");
    expect(engine.createBonusRound("curso-teste").getQuestion().id).toBe("q3");
  });

  it("soma as moedas da rodada ao saldo persistido", async () => {
    const { engine, store, clock } = createEngine();
    await engine.init();
    completeTrail(engine);

    const coinsBefore = engine.getPlayer().coins;
    const game = engine.createBonusRound("curso-teste");
    expect(game.getState().rewardEligible).toBe(true);
    expect(engine.isBonusClaimed("curso-teste")).toBe(false);

    for (let index = 0; index < 5; index += 1) {
      game.recordDodge();
    }
    clock.set(clock.now() + 1_000);
    game.answerLightning("a");
    clock.set(clock.now() + 1_000);
    game.recordDodge();
    game.recordDodge();

    const summary = game.finish();
    expect(summary.totalCoins).toBe(5 + 20 + 6);

    const player = engine.claimBonusRound(summary);
    expect(player.coins).toBe(coinsBefore + summary.totalCoins);
    expect(store.saved?.coins).toBe(player.coins);
    expect(engine.isBonusClaimed("curso-teste")).toBe(true);
    expect(player.bonusClaimedCourseIds).toEqual(["curso-teste"]);
    expect(store.saved?.bonusClaimedCourseIds).toEqual(["curso-teste"]);
  });

  it("credita moedas só na primeira partida e persiste o resgate por trilha", async () => {
    const { engine, store } = createEngine();
    await engine.init();
    completeTrail(engine);

    const coinsBefore = engine.getPlayer().coins;
    const first = engine.claimBonusRound(summaryWith());
    expect(first.coins).toBe(coinsBefore + 36);
    expect(first.bonusClaimedCourseIds).toEqual(["curso-teste"]);

    const second = engine.claimBonusRound(summaryWith());
    expect(second.coins).toBe(first.coins);
    expect(second.bonusClaimedCourseIds).toEqual(["curso-teste"]);
    expect(store.saved?.bonusClaimedCourseIds).toEqual(["curso-teste"]);

    const reloaded = new GameEngine({
      repository: new StaticRepository(buildCatalog()),
      progressStore: store,
      clock: new FixedClock(1_000),
      random: new SequenceRandom(),
      config: { maxLives: 3 },
    });
    await reloaded.init();
    expect(reloaded.isBonusClaimed("curso-teste")).toBe(true);
    expect(reloaded.createBonusRound("curso-teste").getState().rewardEligible).toBe(false);

    const afterReload = reloaded.claimBonusRound(summaryWith());
    expect(afterReload.coins).toBe(first.coins);
    expect(afterReload.bonusClaimedCourseIds).toEqual(["curso-teste"]);
  });

  it("não consome o resgate quando a primeira rodada termina sem moedas", async () => {
    const { engine } = createEngine();
    await engine.init();
    completeTrail(engine);

    const coinsBefore = engine.getPlayer().coins;
    const player = engine.claimBonusRound(
      summaryWith({
        standardDodges: 0,
        standardCoins: 0,
        boostDodges: 0,
        boostCoins: 0,
        lightningBonus: 0,
        lightningCorrect: false,
        dodges: 0,
        totalCoins: 0,
      }),
    );

    expect(player.coins).toBe(coinsBefore);
    expect(player.bonusClaimedCourseIds).toEqual([]);
    expect(engine.isBonusClaimed("curso-teste")).toBe(false);
  });

  it("não credita bônus de uma trilha incompleta", async () => {
    const { engine } = createEngine();
    await engine.init();

    expect(() => engine.claimBonusRound(summaryWith())).toThrow(BonusLockedError);
    expect(engine.getPlayer().coins).toBe(0);
  });

  it("abre o bônus no controller só depois da trilha e credita ao finalizar", async () => {
    const controller = createController();
    await controller.init();

    controller.openBonus("curso-teste");
    expect(controller.getSnapshot().bonus).toBeNull();
    expect(controller.getSnapshot().error).toContain("bônus");

    completeTrailViaController(controller);
    controller.openBonus("curso-teste");
    expect(controller.getSnapshot().bonus?.question.id).toBe("q3");
    expect(controller.getSnapshot().bonus?.rewardEligible).toBe(true);

    const coinsBefore = controller.getSnapshot().player.coins;
    controller.finishBonus(summaryWith());

    expect(controller.getSnapshot().bonus).toBeNull();
    expect(controller.getSnapshot().player.coins).toBe(coinsBefore + 36);
    expect(controller.getSnapshot().player.bonusClaimedCourseIds).toContain(
      "curso-teste",
    );

    controller.openBonus("curso-teste");
    expect(controller.getSnapshot().bonus?.rewardEligible).toBe(false);

    const coinsAfterFirst = controller.getSnapshot().player.coins;
    controller.finishBonus(summaryWith({ rewardEligible: false }));

    expect(controller.getSnapshot().bonus).toBeNull();
    expect(controller.getSnapshot().player.coins).toBe(coinsAfterFirst);
  });
});
