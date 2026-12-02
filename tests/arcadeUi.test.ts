import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { PUNCTUATION_ARCADE } from "../src/content/arcade/punctuationArcade";
import { ArcadeGameModal } from "../src/ui/arcade/ArcadeGameModal";
import { ArcadeTrailMarker } from "../src/ui/arcade/ArcadeTrailMarker";

function renderModal(rewardEligible: boolean): string {
  return renderToStaticMarkup(
    createElement(ArcadeGameModal, {
      content: PUNCTUATION_ARCADE,
      rewardEligible,
      onFinish: () => {},
    }),
  );
}

function renderMarker(props: {
  unlocked: boolean;
  remaining: number;
  claimed: boolean;
}): string {
  return renderToStaticMarkup(
    createElement(ArcadeTrailMarker, {
      ...props,
      onPlay: () => {},
    }),
  );
}

describe("Arcade — interface", () => {
  it("mostra a arena, a frase com lacuna e os controles de toque e teclado", () => {
    const markup = renderModal(true);

    expect(markup).toContain("Arcade de Pontuação e Conjunções");
    expect(markup).toContain("5º ano · sinais e conectivos em ação");
    expect(markup).toContain("1ª partida vale moedas");
    expect(markup).toContain("2 moedas");
    expect(markup).toContain("VEL. 1x");
    expect(markup).toContain("COMBO x0");
    expect(markup).toContain("Encerrar rodada");
    expect(markup).toContain("arcade-game__arena");
    expect(markup).toContain("arcade-game__catchline");
    expect(markup).toContain("arcade-game__reading-card");
    expect(markup).toContain("Leia a frase e escolha a lacuna");
    expect(markup).toContain('aria-label="lacuna para completar"');
    expect(markup).toContain("arcade-game__blank");
    expect(markup).toContain("arcade-game__player");

    const readingCardIndex = markup.indexOf("arcade-game__reading-card");
    const hudIndex = markup.indexOf("arcade-game__hud");
    expect(readingCardIndex).toBeGreaterThan(-1);
    expect(readingCardIndex).toBeLessThan(hudIndex);
    expect(markup).toContain("Toque ou arraste");
    expect(markup).toContain("Mover para a esquerda");
    expect(markup).toContain("Mover para a direita");
    expect(markup).toContain("Teclado");
    expect(markup.match(/data-option-id=/g)).toHaveLength(3);
  });

  it("mostra modo prática depois do resgate", () => {
    const markup = renderModal(false);

    expect(markup).toContain("Moedas já coletadas");
    expect(markup).toContain("modo prática");
    expect(markup).toContain(" pts");
    expect(markup).not.toContain("1ª partida vale moedas");
  });

  it("marca o arcade da trilha como disponível", () => {
    const markup = renderMarker({ unlocked: true, remaining: 0, claimed: false });

    expect(markup).toContain("Jogar Arcade");
    expect(markup).toContain("1ª partida vale moedas");
    expect(markup).toContain("Marco final · Pontuação e conjunções");
    expect(markup).toContain("Arcade de pontuação e conjunções do 5º ano");
  });

  it("marca o arcade como já resgatado", () => {
    const markup = renderMarker({ unlocked: true, remaining: 0, claimed: true });

    expect(markup).toContain("Modo prática");
    expect(markup).toContain("Moedas já coletadas");
    expect(markup).not.toContain("Jogar Arcade");
  });

  it("mostra o bloqueio com as fases restantes", () => {
    const markup = renderMarker({ unlocked: false, remaining: 2, claimed: false });

    expect(markup).toContain("Arcade bloqueado");
    expect(markup).toContain("Faltam 2 fases pra liberar o arcade");
  });
});
