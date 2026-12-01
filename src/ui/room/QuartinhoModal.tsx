import type { ShopItem } from "../../core/entities/index";
import { listRoomItems, roomSlotFor } from "../../core/services/room";
import { ASSET_INDEX, resolveSpriteAsset } from "../../content/assetsMap";
import { Modal } from "../pixel/Modal";
import { ItemThumbnail } from "../pixel/ItemThumbnail";
import { PixelButton } from "../pixel/PixelButton";
import { PlayerAvatar } from "../pixel/PlayerAvatar";
import { TeacherAvatar } from "../pixel/TeacherAvatar";
import { playSoundEffect } from "../sound/soundManager";

export const QUARTINHO_TIP =
  "Oxe, meu bem, teu quartinho tá ficando uma gracinha! Toca no item que ele se ajeita sozinho no cantinho dele, sem aperreio.";

interface QuartinhoModalProps {
  readonly items: readonly ShopItem[];
  readonly ownedItemIds: readonly string[];
  readonly roomItemIds: readonly string[];
  readonly avatarSpriteId?: string | null;
  readonly hatSpriteId?: string | null;
  readonly heldSpriteId?: string | null;
  readonly onToggleItem: (itemId: string) => void;
  readonly onClose: () => void;
}

export function QuartinhoModal({
  items,
  ownedItemIds,
  roomItemIds,
  avatarSpriteId,
  hatSpriteId,
  heldSpriteId,
  onToggleItem,
  onClose,
}: QuartinhoModalProps) {
  const itemsById = new Map(items.map((item) => [item.id, item]));
  const placedItems = roomItemIds
    .map((itemId) => itemsById.get(itemId))
    .filter((item): item is ShopItem => item !== undefined);
  const quickItems = listRoomItems(items, ownedItemIds, roomItemIds);

  return (
    <Modal onClose={onClose} labelledBy="quartinho-title">
      <div className="quartinho">
        <div className="shop__head">
          <div>
            <span className="eyebrow">Teu cantinho</span>
            <h2 id="quartinho-title">Quartinho</h2>
          </div>
          <button
            type="button"
            className="link-button"
            onClick={() => {
              playSoundEffect("click");
              onClose();
            }}
          >
            Fechar ×
          </button>
        </div>

        <div
          className="quartinho__scene"
          role="img"
          aria-label="Quartinho em pixel art com teu avatar"
        >
          <div className="quartinho__wall" aria-hidden="true" />
          <div className="quartinho__window" aria-hidden="true" />
          <div className="quartinho__rug" aria-hidden="true" />
          <div className="quartinho__desk" aria-hidden="true" />
          <div className="quartinho__floor" aria-hidden="true" />

          {placedItems.map((item, index) => {
            const slot = roomSlotFor(item.id, index);
            const url = resolveSpriteAsset(ASSET_INDEX, item.spriteId);
            if (!url) return null;

            return (
              <img
                key={item.id}
                className="quartinho__item pixel-asset"
                data-room-item={item.id}
                data-slot-z={slot.z}
                src={url}
                alt={item.name}
                draggable={false}
                style={{
                  left: `${slot.x}%`,
                  top: `${slot.y}%`,
                  width: `${slot.width}%`,
                  zIndex: slot.z,
                }}
              />
            );
          })}

          <div className="quartinho__avatar">
            <PlayerAvatar
              avatarSpriteId={avatarSpriteId}
              hatSpriteId={hatSpriteId}
              heldSpriteId={heldSpriteId}
              size={72}
              title="Teu avatar no quartinho"
            />
          </div>
        </div>

        <div className="quartinho__tip">
          <TeacherAvatar size={44} className="quartinho__teacher" />
          <p>{QUARTINHO_TIP}</p>
        </div>

        <div className="quartinho__quick">
          <span className="eyebrow">Itens do teu quarto</span>
          {quickItems.length === 0 ? (
            <p className="shop__empty">
              Compra uns móveis na loja pra deixar teu quartinho com a tua cara.
            </p>
          ) : (
            <ul className="quartinho__list" aria-label="Itens do quartinho">
              {quickItems.map(({ item, placed }) => (
                <li
                  key={item.id}
                  className={[
                    "quartinho__list-item",
                    placed ? "quartinho__list-item--placed" : "",
                  ]
                    .filter(Boolean)
                    .join(" ")}
                >
                  <ItemThumbnail
                    item={item}
                    avatarSpriteId={avatarSpriteId}
                    hatSpriteId={hatSpriteId}
                    size={36}
                  />
                  <div className="quartinho__list-info">
                    <strong>{item.name}</strong>
                    <span>{placed ? "No quartinho" : "Guardado"}</span>
                  </div>
                  <PixelButton
                    variant={placed ? "ghost" : "primary"}
                    data-room-toggle={item.id}
                    onClick={() => onToggleItem(item.id)}
                  >
                    {placed ? "Guardar" : "Colocar"}
                  </PixelButton>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </Modal>
  );
}
