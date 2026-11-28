import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { LightningQuestion } from "../src/core/entities/bonus";
import { BonusGameModal } from "../src/ui/bonus/BonusGameModal";
import { BonusTrailMarker } from "../src/ui/bonus/BonusTrailMarker";

const question: LightningQuestion = {
  id: "q-bonus",
  prompt: "Qual verbo termina em -AR?",
  choices: [
    { id: "a", label: "amar" },
    { id: "b", label: "vender" },
  ],
  correctChoiceId: "a",
};

function renderModal(rewardEligible: boolean): string {
  return renderToStaticMarkup(
    createElement(BonusGameModal, {
      courseId: "curso-teste",
      question,
      rewardEligible,
      onFinish: () => {},
    }),
  );
}

function renderMarker(claimed: boolean): string {
  return renderToStaticMarkup(
    createElement(BonusTrailMarker, {
      unlocked: true,
      remaining: 0,
      claimed,
      onPlay: () => {},
    }),
  );
}

describe("Indicação visual do bônus", () => {
  it("mostra que a primeira partida vale moedas", () => {
    const markup = renderModal(true);

    expect(markup).toContain("1ª partida vale moedas");
    expect(markup).toContain("+20");
    expect(markup).toContain("x3");
    expect(markup).not.toContain("Moedas já coletadas");
  });

  it("mostra modo prática depois do resgate", () => {
    const markup = renderModal(false);

    expect(markup).toContain("Moedas já coletadas");
    expect(markup).toContain("modo prática");
    expect(markup).not.toContain("1ª partida vale moedas");
  });

  it("mostra velocidade inicial na HUD", () => {
    expect(renderModal(true)).toContain("VEL. 1x");
  });

  it("marca o marco da trilha como disponível ou já resgatado", () => {
    expect(renderMarker(false)).toContain("1ª partida vale moedas");
    expect(renderMarker(false)).toContain("Jogar bônus Atari");

    const claimed = renderMarker(true);
    expect(claimed).toContain("Moedas já coletadas");
    expect(claimed).toContain("Modo prática");
  });
});
