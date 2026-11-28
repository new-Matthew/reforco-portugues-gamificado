import { useState } from "react";
import {
  GUIDE_BONUS_CLAIMED_SHORT,
  GUIDE_BONUS_FIRST_RUN_SHORT,
} from "../../content/guide";
import { PixelSprite } from "../pixel/PixelSprite";
import { lockSprite, trophySprite } from "../pixel/sprites";
import { playSoundEffect } from "../sound/soundManager";
import { BonusLockedDialog } from "./BonusLockedDialog";

interface BonusTrailMarkerProps {
  readonly unlocked: boolean;
  readonly remaining: number;
  readonly claimed: boolean;
  readonly onPlay: () => void;
}

export function BonusTrailMarker({
  unlocked,
  remaining,
  claimed,
  onPlay,
}: BonusTrailMarkerProps) {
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
      className={`bonus-trail ${
        !unlocked
          ? "bonus-trail--locked"
          : claimed
            ? "bonus-trail--claimed"
            : "bonus-trail--unlocked"
      }`}
      aria-label="Bônus de fim de trilha"
    >
      <span className="bonus-trail__connector" aria-hidden="true" />
      <button
        type="button"
        className="bonus-trail__marker"
        aria-disabled={!unlocked}
        aria-label={
          unlocked
            ? claimed
              ? "Jogar o bônus Atari da trilha em modo prática, sem moedas"
              : "Jogar o bônus Atari da trilha. Primeira partida vale moedas"
            : `Bônus bloqueado. Faltam ${remaining} fase(s) para liberar.`
        }
        onClick={handleClick}
      >
        <span className="bonus-trail__sparkles" aria-hidden="true">
          ✦ ✧ ✦
        </span>
        <span className="bonus-trail__sprite">
          <PixelSprite
            sprite={trophySprite}
            size={72}
            title={
              !unlocked
                ? "Troféu bloqueado"
                : claimed
                  ? "Troféu do bônus já resgatado"
                  : "Troféu do bônus liberado"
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
            ? "Bônus bloqueado"
            : claimed
              ? "Modo prática"
              : "Jogar bônus Atari"}
        </span>
      </button>
      <div className="bonus-trail__copy">
        <span className="eyebrow">Marco final · Arcade</span>
        <p className="bonus-trail__hint">
          {!unlocked
            ? `Faltam ${remaining} ${remaining === 1 ? "fase" : "fases"} pra liberar o bônus. Bora fechar a trilha!`
            : claimed
              ? GUIDE_BONUS_CLAIMED_SHORT
              : GUIDE_BONUS_FIRST_RUN_SHORT}
        </p>
      </div>

      {lockedOpen ? (
        <BonusLockedDialog onClose={() => setLockedOpen(false)} />
      ) : null}
    </section>
  );
}
