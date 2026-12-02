import type { PointerEvent as ReactPointerEvent } from "react";
import { useEffect, useRef, useState } from "react";
import {
  GUIDE_ARCADE_CORRECT,
  GUIDE_ARCADE_FINISH,
  GUIDE_ARCADE_FIRST_RUN,
  GUIDE_ARCADE_INTRO,
  GUIDE_ARCADE_PRACTICE,
  GUIDE_ARCADE_WRONG,
  GUIDE_NAME,
} from "../../content/guide";
import type {
  ArcadeContent,
  ArcadeFeedback,
  ArcadeGameState,
  ArcadeRelation,
  ArcadeRoundSummary,
} from "../../core/entities/arcade";
import {
  ARCADE_COINS_PER_CORRECT,
  ArcadeGame,
  laneFromPointer,
} from "../../core/services/ArcadeGame";
import { Modal } from "../pixel/Modal";
import { PixelButton } from "../pixel/PixelButton";
import { PixelSprite } from "../pixel/PixelSprite";
import { coinSprite, heroSprite } from "../pixel/sprites";
import { playSoundEffect } from "../sound/soundManager";

const RELATION_LABELS: Record<ArcadeRelation, string> = {
  pontuacao: "Pontuação",
  adicao: "Adição",
  oposicao: "Oposição",
  causa: "Causa",
  tempo: "Tempo",
};

interface ArcadeGameModalProps {
  readonly content: ArcadeContent;
  readonly rewardEligible: boolean;
  readonly onFinish: (summary: ArcadeRoundSummary) => void;
}

function formatTime(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, "0")}`;
}

function formatSpeed(multiplier: number): string {
  return Number.isInteger(multiplier)
    ? `${multiplier}x`
    : `${multiplier.toFixed(2).replace(/0$/, "")}x`;
}

function splitSentence(sentence: string): readonly [string, string] {
  const index = sentence.indexOf("___");
  if (index < 0) return [sentence, ""];
  return [sentence.slice(0, index), sentence.slice(index + 3)];
}

export function ArcadeGameModal({
  content,
  rewardEligible,
  onFinish,
}: ArcadeGameModalProps) {
  const [game] = useState(() => {
    const instance = new ArcadeGame(content, { rewardEligible });
    instance.start();
    return instance;
  });
  const [hud, setHud] = useState<ArcadeGameState>(() => game.getState());
  const [summary, setSummary] = useState<ArcadeRoundSummary | null>(null);
  const [feedback, setFeedback] = useState<ArcadeFeedback | null>(null);
  const arenaRef = useRef<HTMLDivElement>(null);
  const pointerActiveRef = useRef(false);
  const feedbackKeyRef = useRef("");
  const feedbackTimerRef = useRef<number | null>(null);
  const awardedRef = useRef(false);

  useEffect(() => {
    let raf = 0;
    let lastTime = performance.now();
    let hudAccumulator = 0;
    let lastStatus = game.getState().status;

    const loop = (time: number): void => {
      const dt = Math.min(64, Math.max(0, time - lastTime));
      lastTime = time;
      const next = game.step(dt);
      hudAccumulator += dt;

      if (hudAccumulator >= 33 || next.status !== lastStatus) {
        hudAccumulator = 0;
        setHud(next);
      }

      if (next.status === "finished" && lastStatus !== "finished") {
        setHud(next);
        setSummary(game.getSummary());
      }

      lastStatus = next.status;
      if (next.status === "finished") return;
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  const feedbackKey = `${hud.correctCount}:${hud.wrongCount}`;
  useEffect(() => {
    if (hud.correctCount + hud.wrongCount === 0) return;
    if (feedbackKey === feedbackKeyRef.current) return;
    feedbackKeyRef.current = feedbackKey;
    if (!hud.feedback) return;

    setFeedback(hud.feedback);
    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      feedbackTimerRef.current = null;
    }, 2_400);
  }, [feedbackKey, hud.correctCount, hud.feedback, hud.wrongCount]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
        event.preventDefault();
        game.moveLeft();
        setHud(game.getState());
      } else if (
        event.key === "ArrowRight" ||
        event.key === "d" ||
        event.key === "D"
      ) {
        event.preventDefault();
        game.moveRight();
        setHud(game.getState());
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [game]);

  const moveFromPointer = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (game.getState().status !== "playing") return;
    const rect = event.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const lane = laneFromPointer(
      (event.clientX - rect.left) / rect.width,
      game.getState().laneCount,
    );
    if (lane === game.getState().lane) return;
    game.moveTo(lane);
    setHud(game.getState());
  };

  const handlePointerDown = (event: ReactPointerEvent<HTMLDivElement>): void => {
    pointerActiveRef.current = true;
    event.currentTarget.setPointerCapture?.(event.pointerId);
    moveFromPointer(event);
  };

  const handlePointerMove = (event: ReactPointerEvent<HTMLDivElement>): void => {
    if (!pointerActiveRef.current) return;
    moveFromPointer(event);
  };

  const handlePointerEnd = (): void => {
    pointerActiveRef.current = false;
  };

  const move = (direction: -1 | 1): void => {
    if (direction === -1) {
      game.moveLeft();
    } else {
      game.moveRight();
    }
    setHud(game.getState());
  };

  const handleEndRound = (): void => {
    if (game.getState().status === "finished") return;
    game.finish();
    setHud(game.getState());
    setSummary(game.getSummary());
  };

  const handleFinish = (): void => {
    if (!summary || awardedRef.current) return;
    awardedRef.current = true;
    playSoundEffect("purchase");
    onFinish(summary);
  };

  const [before, after] = splitSentence(hud.phrase.sentence);
  const hearts = Math.max(0, hud.lives);
  const progress = Math.min(
    100,
    (hud.phraseIndex / Math.max(1, hud.phraseCount)) * 100,
  );

  return (
    <Modal labelledBy="arcade-game-title">
      <div className="arcade-game">
        <header className="arcade-game__head">
          <div>
            <span className="eyebrow">{content.subtitle}</span>
            <h2 id="arcade-game-title">{content.title}</h2>
          </div>
          <button
            type="button"
            className="link-button arcade-game__end"
            onClick={handleEndRound}
          >
            Encerrar rodada
          </button>
        </header>

        <div
          className="arcade-game__phrase arcade-game__reading-card"
          aria-live="polite"
          data-arcade-reading="true"
        >
          <div className="arcade-game__phrase-top">
            <span className="arcade-game__relation">
              {RELATION_LABELS[hud.phrase.relation]}
            </span>
            <span className="arcade-game__reading-hint">
              Leia a frase e escolha a lacuna
            </span>
          </div>
          <p className="arcade-game__sentence">
            {before}
            <span
              className="arcade-game__blank"
              aria-label="lacuna para completar"
            >
              ___
            </span>
            {after}
          </p>
        </div>

        <div className="arcade-game__hud">
          <span className="arcade-game__stat">
            ⏱ {formatTime(hud.roundRemainingMs)}
          </span>
          <span className="arcade-game__stat arcade-game__stat--speed">
            VEL. {formatSpeed(hud.speedMultiplier)}
          </span>
          <span
            className={`arcade-game__stat ${
              hud.rewardEligible
                ? "arcade-game__stat--coin"
                : "arcade-game__stat--practice"
            }`}
          >
            {hud.rewardEligible ? (
              <PixelSprite sprite={coinSprite} size={15} />
            ) : (
              <span aria-hidden="true">✦</span>
            )}
            {hud.totalCoins}
            {hud.rewardEligible ? null : " pts"}
          </span>
          <span
            className="arcade-game__stat"
            aria-label={`${hearts} vidas restantes`}
          >
            {"♥".repeat(hearts)}
            {"♡".repeat(Math.max(0, hud.maxLives - hearts))}
          </span>
          <span className="arcade-game__stat arcade-game__stat--combo">
            COMBO x{hud.combo}
          </span>
        </div>

        <div
          className={`arcade-game__reward${
            hud.rewardEligible ? "" : " arcade-game__reward--claimed"
          }`}
        >
          <span className="arcade-game__reward-title">
            {hud.rewardEligible ? "1ª partida vale moedas" : "Moedas já coletadas"}
          </span>
          <span>
            {hud.rewardEligible ? GUIDE_ARCADE_FIRST_RUN : GUIDE_ARCADE_PRACTICE}
          </span>
        </div>

        <div className="arcade-game__progress" aria-hidden="true">
          <span style={{ width: `${progress}%` }} />
        </div>

        <div
          ref={arenaRef}
          className="arcade-game__arena"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerEnd}
          onPointerCancel={handlePointerEnd}
          onPointerLeave={handlePointerEnd}
          role="application"
          aria-label="Arena do arcade. Toque ou arraste para escolher a pista."
        >
          <div className="arcade-game__lanes" aria-hidden="true">
            {Array.from({ length: hud.laneCount }, (_, lane) => (
              <span key={lane} className="arcade-game__lane" />
            ))}
          </div>

          <div className="arcade-game__catchline" aria-hidden="true" />

          {hud.targets.map((target) => (
            <span
              key={target.id}
              className="arcade-game__target"
              style={{
                left: `${((target.lane + 0.5) / hud.laneCount) * 100}%`,
                top: `${target.progress * 100}%`,
              }}
              data-option-id={target.optionId}
            >
              {target.label}
            </span>
          ))}

          <div
            className="arcade-game__player"
            style={{ left: `${((hud.lane + 0.5) / hud.laneCount) * 100}%` }}
          >
            <PixelSprite sprite={heroSprite} size={44} title="Seu avatar" />
          </div>

          {feedback ? (
            <div
              className={`arcade-game__feedback${
                feedback.correct ? " arcade-game__feedback--correct" : ""
              }`}
              role="status"
            >
              <span className="arcade-game__feedback-name">{GUIDE_NAME}</span>
              <strong>
                {feedback.correct ? GUIDE_ARCADE_CORRECT : GUIDE_ARCADE_WRONG}
              </strong>
              <span>{feedback.explanation}</span>
            </div>
          ) : null}

        </div>

        {hud.status === "finished" && summary ? (
          <div className="arcade-game__summary">
            <div className="arcade-game__summary-card">
              <span className="eyebrow">Fim da rodada</span>
              <h3>
                {summary.rewardEligible ? "Boa, meu bem!" : "Rodada de prática!"}
              </h3>
              <p className="arcade-game__summary-note">{GUIDE_ARCADE_FINISH}</p>
              <ul className="arcade-game__summary-list">
                <li>
                  <span>Acertos</span>
                  <strong>{summary.correctCount}</strong>
                </li>
                <li>
                  <span>Erros</span>
                  <strong>{summary.wrongCount}</strong>
                </li>
                <li>
                  <span>Melhor combo</span>
                  <strong>x{summary.bestCombo}</strong>
                </li>
                <li>
                  <span>{summary.rewardEligible ? "Moedas" : "Pontos"}</span>
                  <strong>+{summary.totalCoins}</strong>
                </li>
                {summary.rewardEligible ? null : (
                  <li>
                    <span>Moedas adicionadas ao saldo</span>
                    <strong>0</strong>
                  </li>
                )}
              </ul>
              <p className="arcade-game__summary-note">
                Cada acerto vale {ARCADE_COINS_PER_CORRECT}{" "}
                {summary.rewardEligible ? "moedas" : "pontos"}.
              </p>
              <PixelButton fullWidth onClick={handleFinish}>
                {summary.rewardEligible
                  ? summary.totalCoins > 0
                    ? `Receber ${summary.totalCoins} moedas`
                    : "Concluir rodada"
                  : "Concluir prática"}
              </PixelButton>
            </div>
          </div>
        ) : null}

        <div className="arcade-game__controls">
          <PixelButton
            variant="secondary"
            sound="none"
            className="arcade-game__control"
            aria-label="Mover para a esquerda"
            onClick={() => move(-1)}
          >
            ◀
          </PixelButton>
          <PixelButton
            variant="secondary"
            sound="none"
            className="arcade-game__control"
            aria-label="Mover para a direita"
            onClick={() => move(1)}
          >
            ▶
          </PixelButton>
        </div>

        <p className="arcade-game__help">
          Teclado: ← → ou A/D · No celular, toque na pista ou arraste o dedo.{" "}
          {GUIDE_ARCADE_INTRO}
        </p>
      </div>
    </Modal>
  );
}
