import { useCallback, useEffect, useRef, useState } from "react";
import {
  GUIDE_BONUS_ALREADY_CLAIMED,
  GUIDE_BONUS_CORRECT,
  GUIDE_BONUS_CORRECT_PRACTICE,
  GUIDE_BONUS_FIRST_RUN,
  GUIDE_BONUS_PRACTICE_SUMMARY,
  GUIDE_BONUS_WRONG,
  GUIDE_NAME,
} from "../../content/guide";
import type {
  BonusGameState,
  BonusRoundSummary,
  LightningQuestion,
} from "../../core/entities/bonus";
import {
  BONUS_BOOST_DURATION_MS,
  BONUS_LANE_COUNT,
  BonusGame,
} from "../../core/services/BonusGame";
import { Modal } from "../pixel/Modal";
import { PixelButton } from "../pixel/PixelButton";
import { PixelSprite } from "../pixel/PixelSprite";
import { coinSprite, heroSprite, trapSprite } from "../pixel/sprites";
import { playSoundEffect } from "../sound/soundManager";
import { drawPixelSprite } from "./canvasSprites";

const ARENA_WIDTH = 300;
const ARENA_HEIGHT = 420;
const LANE_WIDTH = ARENA_WIDTH / BONUS_LANE_COUNT;
const PLAYER_SIZE = 36;
const PLAYER_Y = 338;
const OBSTACLE_SIZE = 36;
const OBSTACLE_SPEED = 0.16;
const SPAWN_INTERVAL_MS = 820;

interface Obstacle {
  readonly id: number;
  readonly lane: number;
  y: number;
  resolved: boolean;
}

interface FloatingText {
  readonly id: number;
  readonly text: string;
  readonly color: string;
  x: number;
  y: number;
  life: number;
}

interface BonusGameModalProps {
  readonly courseId: string;
  readonly question: LightningQuestion;
  readonly rewardEligible: boolean;
  readonly onFinish: (summary: BonusRoundSummary) => void;
}

function laneCenter(lane: number): number {
  return lane * LANE_WIDTH + LANE_WIDTH / 2;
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
    : `${multiplier.toFixed(1)}x`;
}

function drawArena(
  ctx: CanvasRenderingContext2D,
  state: BonusGameState,
  obstacles: readonly Obstacle[],
  floats: readonly FloatingText[],
  time: number,
): void {
  ctx.clearRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  const background = ctx.createLinearGradient(0, 0, 0, ARENA_HEIGHT);
  background.addColorStop(0, state.boostActive ? "#2b1d0a" : "#0b0913");
  background.addColorStop(1, "#14121f");
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, ARENA_WIDTH, ARENA_HEIGHT);

  ctx.strokeStyle = state.boostActive
    ? "rgba(255, 207, 92, 0.2)"
    : "rgba(90, 74, 120, 0.35)";
  ctx.lineWidth = 2;
  const gridOffset = (time * 0.08 * state.speedMultiplier) % 40;
  for (let y = -40 + gridOffset; y < ARENA_HEIGHT; y += 40) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(ARENA_WIDTH, y);
    ctx.stroke();
  }
  for (let x = LANE_WIDTH; x < ARENA_WIDTH; x += LANE_WIDTH) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, ARENA_HEIGHT);
    ctx.stroke();
  }

  ctx.fillStyle = state.boostActive
    ? "rgba(255, 207, 92, 0.08)"
    : "rgba(91, 140, 255, 0.06)";
  ctx.fillRect(state.lane * LANE_WIDTH, 0, LANE_WIDTH, ARENA_HEIGHT);

  for (const obstacle of obstacles) {
    const x = laneCenter(obstacle.lane) - OBSTACLE_SIZE / 2;
    drawPixelSprite(ctx, trapSprite, x, obstacle.y, 3);
  }

  const playerX = laneCenter(state.lane) - PLAYER_SIZE / 2;
  drawPixelSprite(ctx, heroSprite, playerX, PLAYER_Y, 3);
  ctx.strokeStyle = state.boostActive ? "#ffcf5c" : "#57d68d";
  ctx.lineWidth = 2;
  ctx.strokeRect(playerX - 2, PLAYER_Y - 2, PLAYER_SIZE + 4, PLAYER_SIZE + 4);

  ctx.textAlign = "center";
  ctx.font = "bold 16px 'Courier New', monospace";
  for (const float of floats) {
    ctx.globalAlpha = Math.max(0, Math.min(1, float.life / 700));
    ctx.fillStyle = float.color;
    ctx.fillText(float.text, float.x, float.y);
  }
  ctx.globalAlpha = 1;

  if (state.boostActive) {
    ctx.strokeStyle = "rgba(255, 207, 92, 0.8)";
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, ARENA_WIDTH - 4, ARENA_HEIGHT - 4);
  }
}

export function BonusGameModal({
  courseId,
  question,
  rewardEligible,
  onFinish,
}: BonusGameModalProps) {
  const [game] = useState(() => {
    const instance = new BonusGame(courseId, question, { rewardEligible });
    instance.start();
    return instance;
  });
  const [hud, setHud] = useState<BonusGameState>(() => game.getState());
  const [summary, setSummary] = useState<BonusRoundSummary | null>(null);
  const [feedback, setFeedback] = useState<{
    correct: boolean;
    text: string;
  } | null>(null);
  const [answerLocked, setAnswerLocked] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const awardedRef = useRef(false);
  const feedbackTimerRef = useRef<number | null>(null);

  const syncHud = useCallback(() => {
    const next = game.getState();
    setHud(next);
    if (next.status === "finished") {
      setSummary((current) => current ?? game.getSummary());
    }
  }, [game]);

  useEffect(() => {
    return () => {
      if (feedbackTimerRef.current !== null) {
        window.clearTimeout(feedbackTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const obstacles: Obstacle[] = [];
    const floats: FloatingText[] = [];
    let nextId = 1;
    let raf = 0;
    let lastTime = performance.now();
    let spawnAccumulator = 0;
    let hudAccumulator = 0;
    let lastStatus = game.getState().status;
    let lastSpeedLevel = game.getState().speedLevel;

    const loop = (time: number): void => {
      const dt = Math.min(64, Math.max(0, time - lastTime));
      lastTime = time;
      const state = game.tick();

      if (state.status === "playing") {
        if (state.speedLevel > lastSpeedLevel) {
          lastSpeedLevel = state.speedLevel;
          floats.push({
            id: nextId++,
            text: `VEL. ${formatSpeed(state.speedMultiplier)}`,
            color: "#8fb3ff",
            x: ARENA_WIDTH / 2,
            y: 70,
            life: 1_200,
          });
          playSoundEffect("click");
        }

        spawnAccumulator += dt;
        if (spawnAccumulator >= SPAWN_INTERVAL_MS) {
          spawnAccumulator = 0;
          obstacles.push({
            id: nextId++,
            lane: Math.floor(Math.random() * BONUS_LANE_COUNT),
            y: -OBSTACLE_SIZE,
            resolved: false,
          });
        }

        for (const obstacle of obstacles) {
          obstacle.y += OBSTACLE_SPEED * state.speedMultiplier * dt;
          if (obstacle.resolved) continue;
          if (obstacle.y + OBSTACLE_SIZE < PLAYER_Y + 10) continue;

          obstacle.resolved = true;
          const current = game.getState();
          if (obstacle.lane === current.lane) {
            game.recordHit();
            playSoundEffect("wrong");
            floats.push({
              id: nextId++,
              text: "X",
              color: "#ff6b6b",
              x: laneCenter(obstacle.lane),
              y: PLAYER_Y - 12,
              life: 700,
            });
          } else {
            const before = game.getState();
            game.recordDodge();
            const after = game.getState();
            const gained = after.totalCoins - before.totalCoins;
            playSoundEffect("click");
            floats.push({
              id: nextId++,
              text: gained > 0 ? `+${gained}` : "desvio",
              color: after.boostActive ? "#ffcf5c" : "#57d68d",
              x: laneCenter(obstacle.lane),
              y: PLAYER_Y - 12,
              life: 700,
            });
          }

          if (game.getState().status !== "playing") break;
        }

        for (let index = obstacles.length - 1; index >= 0; index -= 1) {
          if (obstacles[index]!.y > ARENA_HEIGHT + OBSTACLE_SIZE) {
            obstacles.splice(index, 1);
          }
        }
      }

      for (const float of floats) {
        float.y -= 0.05 * dt;
        float.life -= dt;
      }
      for (let index = floats.length - 1; index >= 0; index -= 1) {
        if (floats[index]!.life <= 0) floats.splice(index, 1);
      }

      drawArena(ctx, game.getState(), obstacles, floats, time);

      hudAccumulator += dt;
      if (hudAccumulator >= 90) {
        hudAccumulator = 0;
        const next = game.getState();
        setHud(next);
        if (next.status === "finished" && lastStatus !== "finished") {
          setSummary(game.getSummary());
        }
        lastStatus = next.status;
      }

      if (game.getState().status === "finished") {
        setHud(game.getState());
        setSummary(game.getSummary());
        return;
      }
      raf = requestAnimationFrame(loop);
    };

    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === "ArrowLeft" || event.key === "a" || event.key === "A") {
        event.preventDefault();
        game.moveLeft();
        syncHud();
      } else if (
        event.key === "ArrowRight" ||
        event.key === "d" ||
        event.key === "D"
      ) {
        event.preventDefault();
        game.moveRight();
        syncHud();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [game, syncHud]);

  const handleAnswer = (choiceId: string): void => {
    if (hud.status !== "question" || answerLocked) return;
    const correct = choiceId === question.correctChoiceId;
    setAnswerLocked(true);
    playSoundEffect(correct ? "correct" : "wrong");
    const next = game.answerLightning(choiceId);
    setHud(next);
    setFeedback({
      correct,
      text: correct
        ? rewardEligible
          ? GUIDE_BONUS_CORRECT
          : GUIDE_BONUS_CORRECT_PRACTICE
        : `Quase! ${question.dicaCearense ?? GUIDE_BONUS_WRONG}`,
    });

    if (feedbackTimerRef.current !== null) {
      window.clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = window.setTimeout(() => {
      setFeedback(null);
      setAnswerLocked(false);
      setHud(game.getState());
      feedbackTimerRef.current = null;
    }, correct ? 1_800 : 2_400);
  };

  const handleFinish = (): void => {
    if (!summary || awardedRef.current) return;
    awardedRef.current = true;
    playSoundEffect("purchase");
    onFinish(summary);
  };

  const handleEndRound = (): void => {
    if (game.getState().status === "finished") return;
    game.finish();
    setHud(game.getState());
    setSummary(game.getSummary());
  };

  const hearts = Math.max(0, hud.maxHits - hud.hits);
  const boostPercent =
    hud.boostActive && hud.boostRemainingMs > 0
      ? Math.min(100, (hud.boostRemainingMs / BONUS_BOOST_DURATION_MS) * 100)
      : 0;

  return (
    <Modal labelledBy="bonus-game-title">
      <div className="bonus-game">
        <header className="bonus-game__head">
          <div>
            <span className="eyebrow">Bônus de fim de trilha</span>
            <h2 id="bonus-game-title">Arena Atari</h2>
          </div>
          <button
            type="button"
            className="link-button bonus-game__end"
            onClick={handleEndRound}
          >
            Encerrar rodada
          </button>
        </header>

        <div
          className={`bonus-game__reward${
            rewardEligible ? "" : " bonus-game__reward--claimed"
          }`}
        >
          <span className="bonus-game__reward-title">
            {rewardEligible ? "1ª partida vale moedas" : "Moedas já coletadas"}
          </span>
          <span>
            {rewardEligible ? GUIDE_BONUS_FIRST_RUN : GUIDE_BONUS_ALREADY_CLAIMED}
          </span>
        </div>

        <div className="bonus-game__hud">
          <span className="bonus-game__stat">
            ⏱ {formatTime(hud.roundRemainingMs)}
          </span>
          <span
            className="bonus-game__stat bonus-game__stat--speed"
            title={`Velocidade nível ${hud.speedLevel} de ${hud.speedMaxLevel}`}
          >
            VEL. {formatSpeed(hud.speedMultiplier)}
          </span>
          <span
            className={`bonus-game__stat ${
              rewardEligible
                ? "bonus-game__stat--coin"
                : "bonus-game__stat--practice"
            }`}
          >
            {rewardEligible ? (
              <PixelSprite sprite={coinSprite} size={15} />
            ) : (
              <span aria-hidden="true">✦</span>
            )}
            {hud.totalCoins}
            {rewardEligible ? null : " pts"}
          </span>
          <span
            className="bonus-game__stat"
            aria-label={`${hearts} vidas restantes`}
          >
            {"♥".repeat(hearts)}
            {"♡".repeat(Math.max(0, hud.maxHits - hearts))}
          </span>
        </div>

        <div className="bonus-game__cap">
          {rewardEligible ? "Moedas padrão" : "Pontos padrão"}:{" "}
          {hud.standardCoins}/{hud.standardCoinCap}
          {rewardEligible ? null : " · modo prática"}
        </div>

        <div
          className={`bonus-game__boost${hud.boostActive ? " bonus-game__boost--active" : ""}`}
        >
          {hud.boostActive ? (
            <>
              <span className="bonus-game__boost-label">
                ⚡ x{hud.boostMultiplier} por desvio
                {rewardEligible ? null : " (prática)"}
              </span>
              <div className="bonus-game__boost-bar" aria-hidden="true">
                <span style={{ width: `${boostPercent}%` }} />
              </div>
              <span className="bonus-game__boost-time">
                {(hud.boostRemainingMs / 1000).toFixed(1)}s
              </span>
            </>
          ) : (
            <span className="bonus-game__boost-label">
              Pergunta relâmpago: +20 {rewardEligible ? "moedas" : "pts"} e x
              {hud.boostMultiplier} por 30s
              {rewardEligible ? null : " (prática)"}
            </span>
          )}
        </div>

        <div className="bonus-game__arena">
          <canvas
            ref={canvasRef}
            className="bonus-game__canvas"
            width={ARENA_WIDTH}
            height={ARENA_HEIGHT}
            role="img"
            aria-label="Arena do minigame com três faixas. Desvie das armadilhas."
          />

          {feedback ? (
            <div
              className={`bonus-game__feedback${feedback.correct ? " bonus-game__feedback--correct" : ""}`}
              role="status"
            >
              <span className="bonus-game__feedback-name">{GUIDE_NAME}</span>
              {feedback.text}
            </div>
          ) : null}

          {hud.status === "question" ? (
            <div
              className="bonus-game__question"
              role="dialog"
              aria-modal="true"
              aria-labelledby="lightning-title"
            >
              <div className="bonus-game__question-card">
                <span className="eyebrow">Pergunta relâmpago</span>
                <h3 id="lightning-title">{question.prompt}</h3>
                <ul className="bonus-game__choices">
                  {question.choices.map((choice) => (
                    <li key={choice.id}>
                      <button
                        type="button"
                        className="choice-button"
                        disabled={answerLocked}
                        onClick={() => handleAnswer(choice.id)}
                      >
                        <span className="choice-button__marker">▸</span>
                        <span>{choice.label}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ) : null}

          {summary ? (
            <div className="bonus-game__summary">
              <div className="bonus-game__summary-card">
                <span className="eyebrow">Fim da rodada</span>
                <h3>
                  {summary.rewardEligible
                    ? summary.lightningCorrect
                      ? "Boa, relâmpago!"
                      : "Rodada concluída!"
                    : "Rodada de prática!"}
                </h3>
                <ul className="bonus-game__summary-list">
                  <li>
                    <span>Desvios</span>
                    <strong>{summary.dodges}</strong>
                  </li>
                  <li>
                    <span>{summary.rewardEligible ? "Moedas padrão" : "Pontos padrão"}</span>
                    <strong>
                      +{summary.standardCoins}/{hud.standardCoinCap}
                    </strong>
                  </li>
                  <li>
                    <span>{summary.rewardEligible ? "Moedas no boost x3" : "Pontos no boost x3"}</span>
                    <strong>+{summary.boostCoins}</strong>
                  </li>
                  <li>
                    <span>Bônus relâmpago</span>
                    <strong>+{summary.lightningBonus}</strong>
                  </li>
                  <li className="bonus-game__summary-total">
                    <span>{summary.rewardEligible ? "Total da rodada" : "Pontuação da rodada"}</span>
                    <strong>
                      +{summary.totalCoins}{" "}
                      {summary.rewardEligible ? "moedas" : "pts"}
                    </strong>
                  </li>
                  {summary.rewardEligible ? null : (
                    <li>
                      <span>Moedas adicionadas ao saldo</span>
                      <strong>0</strong>
                    </li>
                  )}
                </ul>
                {summary.rewardEligible ? null : (
                  <p className="bonus-game__summary-note">
                    {GUIDE_BONUS_PRACTICE_SUMMARY}
                  </p>
                )}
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
        </div>

        <div className="bonus-game__controls">
          <PixelButton
            variant="secondary"
            sound="none"
            aria-label="Mover para a esquerda"
            onClick={() => {
              game.moveLeft();
              syncHud();
            }}
          >
            ◀
          </PixelButton>
          <PixelButton
            variant="secondary"
            sound="none"
            aria-label="Mover para a direita"
            onClick={() => {
              game.moveRight();
              syncHud();
            }}
          >
            ▶
          </PixelButton>
        </div>

        <p className="bonus-game__help">
          Teclado: ← → ou A/D · No celular, usa os botões.{" "}
          {rewardEligible
            ? "Cada desvio vale 1 moeda até 10; no boost, vale 3."
            : "Modo prática: os desvios contam pontos, mas não somam moedas ao saldo."}
        </p>
      </div>
    </Modal>
  );
}
