import type { ShopItem, ShopItemCategory } from "../../core/entities/index";
import { listOwnedItems } from "../../core/services/inventory";
import { PixelButton } from "../pixel/PixelButton";
import { ItemThumbnail } from "../pixel/ItemThumbnail";
import { playSoundEffect } from "../sound/soundManager";

interface InventoryListProps {
  readonly items: readonly ShopItem[];
  readonly ownedItemIds: readonly string[];
  readonly equippedItemIds: readonly string[];
  readonly onEquip: (itemId: string) => void;
  readonly onUnequip: (category: ShopItemCategory) => void;
}

const CATEGORY_LABELS: Readonly<Record<ShopItemCategory, string>> = {
  hat: "Chapéu",
  avatar: "Avatar",
  grimorio: "Grimório",
  quarto: "Quartinho",
};

export function InventoryList({
  items,
  ownedItemIds,
  equippedItemIds,
  onEquip,
  onUnequip,
}: InventoryListProps) {
  const ownedItems = listOwnedItems(items, ownedItemIds);

  if (ownedItems.length === 0) {
    return (
      <p className="shop__empty">
        Seu inventário está vazio. Compre itens na loja para personalizar o
        explorador.
      </p>
    );
  }

  return (
    <ul className="shop__grid" aria-label="Itens do inventário">
      {ownedItems.map((item) => {
        const equipped = equippedItemIds.includes(item.id);

        return (
          <li
            key={item.id}
            className={[
              "shop-item",
              equipped ? "shop-item--equipped" : "",
              "shop-item--owned",
            ]
              .filter(Boolean)
              .join(" ")}
          >
            <div className="shop-item__preview" data-preview-item={item.id}>
              <ItemThumbnail item={item} size={48} />
            </div>
            <div className="shop-item__info">
              <strong>{item.name}</strong>
              <p>{item.description ?? "Item de customização pixel art."}</p>
              <span className="shop-item__category">
                {CATEGORY_LABELS[item.category]}
              </span>
            </div>
            <div className="shop-item__actions">
              {item.category === "quarto" ? (
                <span className="shop-item__owned">Decore no Quartinho</span>
              ) : equipped ? (
                <>
                  <span className="shop-item__equipped">Equipado</span>
                  <PixelButton
                    variant="ghost"
                    onClick={() => onUnequip(item.category)}
                  >
                    Remover
                  </PixelButton>
                </>
              ) : (
                <PixelButton
                  sound="none"
                  onClick={() => {
                    playSoundEffect("purchase");
                    onEquip(item.id);
                  }}
                >
                  Equipar
                </PixelButton>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
