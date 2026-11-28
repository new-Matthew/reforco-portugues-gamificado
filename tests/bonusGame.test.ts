import { describe, expect, it } from "vitest";
import type { LightningQuestion } from "../src/core/entities/bonus";
import {
  BONUS_BOOST_DURATION_MS,
  BONUS_LIGHTNING_BONUS,
  BONUS_MAX_SPEED_LEVEL,
  BONUS_SPEED_LEVEL_DURATION_MS,
  BONUS_SPEED_MULTIPLIERS,
  BONUS_STANDARD_COIN_CAP,
  BonusGame,
  selectLightningQuestion,
} from "../src/core/services/BonusGame";
import { buildCatalog, FixedClock } from "./support/fixtures";

const lightningQuestion: LightningQuestion = {
  id: "q-bonus",
  prompt: "Qual verbo termina em -AR?",
  choices: [
    { id: "a", label: "amar" },
    { id: "b", label: "vender" },
  ],
  correctChoiceId: "a",
  dicaCearense: "Olha o final do verbo, macho.",
};

function createGame(): { game: BonusGame; clock: FixedClock } {
  const clock = new FixedClock(1_000);
  const game = new BonusGame("curso-teste", lightningQuestion, { clock });
  game.start();
  return { game, clock };
}

describe("BonusGame", () => {
  it("concede 1 moeda por desvio até o teto de 10 moedas padrão", () => {
    const { game, clock } = createGame();

    for (let index = 0; index < 3; index += 1) {
      game.recordDodge();
    }
    expect(game.getState().standardCoins).toBe(3);

    for (let index = 0; index < 2; index += 1) {
      game.recordDodge();
    }
    expect(game.getState().status).toBe("question");

    game.answerLightning("b");
    expect(game.getState().status).toBe("playing");

    for (let index = 0; index < 10; index += 1) {
      clock.set(clock.now() + 10);
      game.recordDodge();
    }

    const state = game.getState();
    expect(state.standardDodges).toBe(15);
    expect(state.standardCoins).toBe(BONUS_STANDARD_COIN_CAP);
    expect(state.boostCoins).toBe(0);
    expect(state.lightningBonus).toBe(0);
    expect(state.totalCoins).toBe(BONUS_STANDARD_COIN_CAP);
  });

  it("acerto na pergunta relâmpago concede +20 e 3 moedas por desvio durante 30s", () => {
    const { game, clock } = createGame();

    for (let index = 0; index < 5; index += 1) {
      game.recordDodge();
    }
    expect(game.getState().status).toBe("question");

    const answered = game.answerLightning("a");
    expect(answered.lightningCorrect).toBe(true);
    expect(answered.lightningBonus).toBe(BONUS_LIGHTNING_BONUS);
    expect(answered.boostActive).toBe(true);
    expect(answered.boostRemainingMs).toBe(BONUS_BOOST_DURATION_MS);

    for (let index = 0; index < 4; index += 1) {
      clock.set(clock.now() + 1_000);
      game.recordDodge();
    }

    const boosted = game.getState();
    expect(boosted.standardCoins).toBe(5);
    expect(boosted.boostDodges).toBe(4);
    expect(boosted.boostCoins).toBe(12);

    clock.set(clock.now() + BONUS_BOOST_DURATION_MS);
    expect(game.tick().boostActive).toBe(false);

    game.recordDodge();
    expect(game.getState().standardCoins).toBe(6);

    const summary = game.finish();
    expect(summary.totalCoins).toBe(5 + 12 + BONUS_LIGHTNING_BONUS + 1);
  });

  it("encerra a rodada após três colisões", () => {
    const { game } = createGame();

    game.recordHit();
    game.recordHit();
    expect(game.getState().status).toBe("playing");

    game.recordHit();
    expect(game.getState().status).toBe("finished");
    expect(game.getSummary().hits).toBe(3);
  });

  it("reinicia o estado da rodada ao chamar start novamente", () => {
    const { game } = createGame();
    game.recordDodge();
    game.recordDodge();

    const restarted = game.start();
    expect(restarted.status).toBe("playing");
    expect(restarted.dodges).toBe(0);
    expect(restarted.standardCoins).toBe(0);
    expect(restarted.totalCoins).toBe(0);
  });

  it("não move a faixa enquanto a pergunta relâmpago está aberta", () => {
    const { game } = createGame();
    const startLane = game.getState().lane;
    for (let index = 0; index < 5; index += 1) {
      game.recordDodge();
    }
    expect(game.getState().status).toBe("question");

    game.moveLeft();
    expect(game.getState().lane).toBe(startLane);
  });

  it("aumenta a velocidade por tempo até o nível máximo", () => {
    const { game, clock } = createGame();
    expect(game.getState().speedLevel).toBe(1);
    expect(game.getState().speedMultiplier).toBe(BONUS_SPEED_MULTIPLIERS[0]);
    expect(game.getState().speedMaxLevel).toBe(BONUS_MAX_SPEED_LEVEL);

    clock.set(clock.now() + BONUS_SPEED_LEVEL_DURATION_MS);
    const level2 = game.tick();
    expect(level2.speedLevel).toBe(2);
    expect(level2.speedMultiplier).toBe(BONUS_SPEED_MULTIPLIERS[1]);

    clock.set(clock.now() + BONUS_SPEED_LEVEL_DURATION_MS * 3);
    const max = game.tick();
    expect(max.speedLevel).toBe(BONUS_MAX_SPEED_LEVEL);
    expect(max.speedMultiplier).toBe(
      BONUS_SPEED_MULTIPLIERS[BONUS_MAX_SPEED_LEVEL - 1],
    );
  });

  it("congela a velocidade enquanto a pergunta relâmpago está aberta", () => {
    const { game, clock } = createGame();
    clock.set(clock.now() + BONUS_SPEED_LEVEL_DURATION_MS * 2);
    expect(game.tick().speedLevel).toBe(3);

    for (let index = 0; index < 5; index += 1) {
      game.recordDodge();
    }
    expect(game.getState().status).toBe("question");
    const pausedLevel = game.getState().speedLevel;

    clock.set(clock.now() + BONUS_SPEED_LEVEL_DURATION_MS * 3);
    expect(game.tick().speedLevel).toBe(pausedLevel);
  });

  it("expõe modo prática quando a recompensa não está disponível", () => {
    const clock = new FixedClock(1_000);
    const game = new BonusGame("curso-teste", lightningQuestion, {
      clock,
      rewardEligible: false,
    });
    game.start();

    expect(game.getState().rewardEligible).toBe(false);
    game.recordDodge();
    const summary = game.finish();
    expect(summary.rewardEligible).toBe(false);
  });

  it("seleciona a pergunta relâmpago do conteúdo da trilha", () => {
    const course = buildCatalog().courses[0];
    expect(course).toBeDefined();

    const question = selectLightningQuestion(course!);
    expect(question?.id).toBe("q3");
    expect(question?.correctChoiceId).toBe("a");
  });
});
