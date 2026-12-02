import { useState } from "react";
import {
  GUIDE_ARCADE_CLAIMED_SHORT,
  GUIDE_ARCADE_FIRST_RUN_SHORT,
  GUIDE_ARCADE_LOCKED_LINES,
  GUIDE_ARCADE_LOCKED_TITLE,
  GUIDE_NAME,
  GUIDE_ROLE,
} from "../../content/guide";
import { Modal } from "../pixel/Modal";
import { PixelButton } from "../pixel/PixelButton";
import { PixelSprite } from "../pixel/PixelSprite";
import { TeacherAvatar } from "../pixel/TeacherAvatar";
import { lockSprite, starSprite } from "../pixel/sprites";
import { playSoundEffect } from "../sound/soundManager";

interface ArcadeTrailMarkerProps {
  readonly unlocked: boolean;
  readonly remaining: number;
  readonly claimed: boolean;
  readonly onPlay: () => void;
}

export function ArcadeTrailMarker({
  unlocked,
  remaining,
  claimed,
  onPlay,
}: ArcadeTrailMarkerProps) {
  const [lockedOpen, setLockedOpen] = useState(false);

  const handleClick = (): void => {
    playSoundEffect("click");
    if (!unlocked) {
      setLockedOpen(true);
      return;
    }
    onPlay();
  };

  return (
    <section
      className={`bonus-trail arcade-trail ${
        !unlocked
          ? "bonus-trail--locked"
          : claimed
            ? "bonus-trail--claimed"
            : "bonus-trail--unlocked"
      }`}
      aria-label="Arcade de pontuação e conjunções do 5º ano"
    >
      <span className="bonus-trail__connector" aria-hidden="true" />
      <button
        type="button"
        className="bonus-trail__marker"
        aria-disabled={!unlocked}
        aria-label={
          unlocked
            ? claimed
              ? "Jogar o arcade de pontuação e conjunções em modo prática, sem moedas"
              : "Jogar o arcade de pontuação e conjunções. Primeira partida vale moedas"
            : `Arcade bloqueado. Faltam ${remaining} fase(s) para liberar.`
        }
        onClick={handleClick}
      >
        <span className="bonus-trail__sparkles" aria-hidden="true">
          ✦ ✧ ✦
        </span>
        <span className="bonus-trail__sprite">
          <PixelSprite
            sprite={starSprite}
            size={72}
            title={
              !unlocked
                ? "Arcade bloqueado"
                : claimed
                  ? "Arcade já resgatado"
                  : "Arcade liberado"
            }
          />
        </span>
        {!unlocked ? (
          <span className="bonus-trail__lock">
            <PixelSprite sprite={lockSprite} size={22} />
          </span>
        ) : null}
        {unlocked ? (
          <span className="bonus-trail__reward">
            {claimed ? "Moedas já coletadas" : "1ª partida vale moedas"}
          </span>
        ) : null}
        <span className="bonus-trail__label">
          {!unlocked
            ? "Arcade bloqueado"
            : claimed
              ? "Modo prática"
              : "Jogar Arcade"}
        </span>
      </button>
      <div className="bonus-trail__copy">
        <span className="eyebrow">Marco final · Pontuação e conjunções</span>
        <p className="bonus-trail__hint">
          {!unlocked
            ? `Faltam ${remaining} ${remaining === 1 ? "fase" : "fases"} pra liberar o arcade. Bora fechar a trilha!`
            : claimed
              ? GUIDE_ARCADE_CLAIMED_SHORT
              : GUIDE_ARCADE_FIRST_RUN_SHORT}
        </p>
      </div>

      {lockedOpen ? (
        <Modal onClose={() => setLockedOpen(false)} labelledBy="arcade-locked-title">
          <div className="npc-dialog">
            <div className="npc-dialog__portrait">
              <TeacherAvatar size={72} title={GUIDE_NAME} />
            </div>
            <div className="npc-dialog__bubble">
              <span className="eyebrow npc-dialog__role">{GUIDE_ROLE}</span>
              <h2 id="arcade-locked-title" className="npc-dialog__name">
                {GUIDE_NAME}
              </h2>
              <p className="npc-dialog__greeting">{GUIDE_ARCADE_LOCKED_TITLE}</p>
              {GUIDE_ARCADE_LOCKED_LINES.map((line) => (
                <p key={line}>{line}</p>
              ))}
            </div>
          </div>
          <div className="modal-actions">
            <PixelButton onClick={() => setLockedOpen(false)}>
              Entendi, bora estudar!
            </PixelButton>
          </div>
        </Modal>
      ) : null}
    </section>
  );
}
