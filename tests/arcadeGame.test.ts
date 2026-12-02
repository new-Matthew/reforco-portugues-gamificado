import { describe, expect, it } from "vitest";
import type {
  ArcadeContent,
  ArcadePhrase,
} from "../src/core/entities/arcade";
import type { RandomProvider } from "../src/core/ports/system";
import {
  ARCADE_CATCH_PROGRESS,
  ARCADE_COINS_PER_CORRECT,
  ARCADE_MAX_LIVES,
  ARCADE_MAX_SPEED_LEVEL,
  ARCADE_SPEED_LEVEL_DURATION_MS,
  ARCADE_SPEED_MULTIPLIERS,
  ARCADE_TARGET_FALL_MS,
  ArcadeGame,
  laneFromPointer,
  type ArcadeGameOptions,
} from "../src/core/services/ArcadeGame";
import { PUNCTUATION_ARCADE } from "../src/content/arcade/punctuationArcade";
import { FixedClock } from "./support/fixtures";

const noShuffle: RandomProvider = { next: () => 0.999 };

const phraseOne: ArcadePhrase = {
  id: "p1",
  sentence: "Estudei bastante___ não perdi o foco.",
  options: [
    { id: "a", label: "e" },
    { id: "b", label: "mas" },
    { id: "c", label: "porque" },
    { id: "d", label: "quando" },
  ],
  correctOptionId: "a",
  explanation: "A conjunção 'e' soma duas ideias.",
  relation: "adicao",
};

const phraseTwo: ArcadePhrase = {
  id: "p2",
  sentence: "Fiquei em casa___ estava doente.",
  options: [
    { id: "a", label: "porque" },
    { id: "b", label: "mas" },
    { id: "c", label: "e" },
    { id: "d", label: "quando" },
  ],
  correctOptionId: "a",
  explanation: "'Porque' introduz a causa.",
  relation: "causa",
};

const phraseThree: ArcadePhrase = {
  id: "p3",
  sentence: "Que susto o trovão deu___",
  options: [
    { id: "a", label: "!" },
    { id: "b", label: "?" },
    { id: "c", label: "." },
    { id: "d", label: "," },
  ],
  correctOptionId: "a",
  explanation: "A exclamação marca surpresa.",
  relation: "pontuacao",
};

const content: ArcadeContent = {
  courseId: "curso-teste",
  title: "Arcade de teste",
  subtitle: "Teste",
  phrases: [phraseOne, phraseTwo, phraseThree],
};

function createGame(options: Partial<ArcadeGameOptions> = {}): {
  game: ArcadeGame;
  clock: FixedClock;
} {
  const clock = new FixedClock(1_000);
  const game = new ArcadeGame(content, {
    clock,
    random: noShuffle,
    phraseLimit: content.phrases.length,
    ...options,
  });
  game.start();
  return { game, clock };
}

describe("Conteúdo do arcade do 5º ano", () => {
  it("cobre pontuação e as quatro relações de sentido com lacuna válida", () => {
    const relations = new Set(
      PUNCTUATION_ARCADE.phrases.map((phrase) => phrase.relation),
    );

    expect(relations).toEqual(
      new Set(["pontuacao", "adicao", "oposicao", "causa", "tempo"]),
    );

    const punctuationLabels = PUNCTUATION_ARCADE.phrases
      .filter((phrase) => phrase.relation === "pontuacao")
      .flatMap((phrase) => phrase.options.map((option) => option.label));

    expect(punctuationLabels).toEqual(
      expect.arrayContaining(["!", "?", ":", ",", ";"]),
    );

    for (const phrase of PUNCTUATION_ARCADE.phrases) {
      expect(phrase.sentence).toContain("___");
      expect(
        phrase.options.some((option) => option.id === phrase.correctOptionId),
      ).toBe(true);
      expect(phrase.explanation.length).toBeGreaterThan(0);
    }
  });
});

describe("ArcadeGame", () => {
  it("sempre inclui a opção correta na onda e distribui os alvos nas pistas", () => {
    const { game } = createGame();
    const state = game.getState();

    expect(state.targets).toHaveLength(3);
    expect(
      state.targets.some((target) => target.optionId === state.phrase.correctOptionId),
    ).toBe(true);
    expect(new Set(state.targets.map((target) => target.lane))).toEqual(
      new Set([0, 1, 2]),
    );
  });

  it("dá tempo real de leitura antes do alvo cruzar a linha de captura", () => {
    const { game } = createGame();
    const timeToCatchAtStart =
      (ARCADE_TARGET_FALL_MS * ARCADE_CATCH_PROGRESS) /
      ARCADE_SPEED_MULTIPLIERS[0];

    expect(timeToCatchAtStart).toBeGreaterThanOrEqual(6_000);

    const reading = game.step(4_500);
    expect(reading.targets).toHaveLength(3);
    expect(reading.correctCount).toBe(0);
    expect(reading.wrongCount).toBe(0);
  });

  it("escala a velocidade em passos curtos sem sufocar a leitura no topo", () => {
    expect(ARCADE_SPEED_MULTIPLIERS[0]).toBe(1);

    for (let index = 1; index < ARCADE_SPEED_MULTIPLIERS.length; index += 1) {
      const previous = ARCADE_SPEED_MULTIPLIERS[index - 1];
      const current = ARCADE_SPEED_MULTIPLIERS[index];
      expect(current).toBeGreaterThan(previous);
      expect(current - previous).toBeLessThanOrEqual(0.16);

      const timeToCatch =
        (ARCADE_TARGET_FALL_MS * ARCADE_CATCH_PROGRESS) / current;
      expect(timeToCatch).toBeGreaterThanOrEqual(3_500);
    }
  });

  it("pegar o sinal correto pontua, avança a frase e mostra a explicação", () => {
    const { game } = createGame();
    game.moveTo(0);

    const state = game.step(ARCADE_TARGET_FALL_MS);

    expect(state.correctCount).toBe(1);
    expect(state.wrongCount).toBe(0);
    expect(state.combo).toBe(1);
    expect(state.totalCoins).toBe(ARCADE_COINS_PER_CORRECT);
    expect(state.phrase.id).toBe("p2");
    expect(state.feedback?.correct).toBe(true);
    expect(state.feedback?.relation).toBe("adicao");
    expect(state.feedback?.explanation).toBe(phraseOne.explanation);
  });

  it("pegar um conectivo errado perde vida, zera o combo e mantém a frase", () => {
    const { game } = createGame();
    game.moveTo(1);

    const state = game.step(ARCADE_TARGET_FALL_MS);

    expect(state.lives).toBe(ARCADE_MAX_LIVES - 1);
    expect(state.wrongCount).toBe(1);
    expect(state.correctCount).toBe(0);
    expect(state.combo).toBe(0);
    expect(state.totalCoins).toBe(0);
    expect(state.phrase.id).toBe("p1");
    expect(state.feedback?.correct).toBe(false);
    expect(state.feedback?.explanation).toBe(phraseOne.explanation);
  });

  it("aumenta a velocidade a cada dois acertos até o teto", () => {
    const { game } = createGame();

    game.moveTo(0);
    game.step(ARCADE_TARGET_FALL_MS);
    expect(game.getState().speedLevel).toBe(1);

    game.moveTo(0);
    game.step(ARCADE_TARGET_FALL_MS);
    const boosted = game.getState();
    expect(boosted.correctCount).toBe(2);
    expect(boosted.combo).toBe(2);
    expect(boosted.bestCombo).toBe(2);
    expect(boosted.speedLevel).toBe(2);
    expect(boosted.speedMultiplier).toBe(ARCADE_SPEED_MULTIPLIERS[1]);
  });

  it("aumenta a velocidade com o tempo de rodada", () => {
    const { game, clock } = createGame({ roundDurationMs: 120_000 });
    expect(game.getState().speedLevel).toBe(1);

    clock.set(clock.now() + ARCADE_SPEED_LEVEL_DURATION_MS - 1);
    expect(game.getState().speedLevel).toBe(1);

    clock.set(clock.now() + 1);
    expect(game.getState().speedLevel).toBe(2);

    clock.set(clock.now() + ARCADE_SPEED_LEVEL_DURATION_MS * 4);
    expect(game.getState().speedLevel).toBe(ARCADE_MAX_SPEED_LEVEL);
  });

  it("termina ao concluir todas as frases e resume a pontuação", () => {
    const { game } = createGame({ phrases: [phraseOne] });
    game.moveTo(0);

    const state = game.step(ARCADE_TARGET_FALL_MS);
    expect(state.status).toBe("finished");

    const summary = game.getSummary();
    expect(summary.courseId).toBe("curso-teste");
    expect(summary.phraseCount).toBe(1);
    expect(summary.correctCount).toBe(1);
    expect(summary.totalCoins).toBe(ARCADE_COINS_PER_CORRECT);
    expect(summary.rewardEligible).toBe(true);
  });

  it("termina quando as vidas acabam", () => {
    const { game } = createGame({ maxLives: 2 });

    game.moveTo(1);
    game.step(ARCADE_TARGET_FALL_MS);
    game.moveTo(1);
    const state = game.step(ARCADE_TARGET_FALL_MS);

    expect(state.status).toBe("finished");
    expect(state.lives).toBe(0);
    expect(state.wrongCount).toBe(2);
  });

  it("termina pelo tempo limite no tick", () => {
    const { game, clock } = createGame({ roundDurationMs: 5_000 });
    clock.set(clock.now() + 5_000);

    expect(game.tick().status).toBe("finished");
  });

  it("respeita o modo prática no resumo", () => {
    const { game } = createGame({ rewardEligible: false, phrases: [phraseOne] });
    game.moveTo(0);
    game.step(ARCADE_TARGET_FALL_MS);

    expect(game.getSummary().rewardEligible).toBe(false);
  });

  it("limita a pista e converte o toque em pista", () => {
    const { game } = createGame();

    expect(game.moveTo(-8).lane).toBe(0);
    expect(game.moveTo(99).lane).toBe(2);

    expect(laneFromPointer(-1, 3)).toBe(0);
    expect(laneFromPointer(0.1, 3)).toBe(0);
    expect(laneFromPointer(0.5, 3)).toBe(1);
    expect(laneFromPointer(0.9, 3)).toBe(2);
    expect(laneFromPointer(2, 3)).toBe(2);
    expect(laneFromPointer(0.5, 1)).toBe(0);
  });
});
