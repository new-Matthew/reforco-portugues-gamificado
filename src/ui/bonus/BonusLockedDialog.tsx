import {
  GUIDE_BONUS_LOCKED_LINES,
  GUIDE_BONUS_LOCKED_TITLE,
  GUIDE_NAME,
  GUIDE_ROLE,
} from "../../content/guide";
import { Modal } from "../pixel/Modal";
import { PixelButton } from "../pixel/PixelButton";
import { TeacherAvatar } from "../pixel/TeacherAvatar";

interface BonusLockedDialogProps {
  readonly onClose: () => void;
}

export function BonusLockedDialog({ onClose }: BonusLockedDialogProps) {
  return (
    <Modal onClose={onClose} labelledBy="bonus-locked-title">
      <div className="npc-dialog">
        <div className="npc-dialog__portrait">
          <TeacherAvatar size={72} title={GUIDE_NAME} />
        </div>
        <div className="npc-dialog__bubble">
          <span className="eyebrow npc-dialog__role">{GUIDE_ROLE}</span>
          <h2 id="bonus-locked-title" className="npc-dialog__name">
            {GUIDE_NAME}
          </h2>
          <p className="npc-dialog__greeting">{GUIDE_BONUS_LOCKED_TITLE}</p>
          {GUIDE_BONUS_LOCKED_LINES.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </div>
      </div>
      <div className="modal-actions">
        <PixelButton onClick={onClose}>Entendi, bora estudar!</PixelButton>
      </div>
    </Modal>
  );
}
