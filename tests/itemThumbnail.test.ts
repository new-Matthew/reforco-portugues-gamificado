import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { DEFAULT_SHOP_CATALOG } from "../src/core/data/shopCatalog";
import type { ShopItem } from "../src/core/entities/shop";
import { ItemThumbnail } from "../src/ui/pixel/ItemThumbnail";
import { InventoryModal } from "../src/ui/screens/InventoryModal";
import { ShopModal } from "../src/ui/screens/ShopModal";

const AVATAR_ID = "avatar-borocoxinha";
const HAT_ID = "hat-crown";
const GRIMORIO_ID = "borocoxinha";

function catalogItem(id: string): ShopItem {
  const item = DEFAULT_SHOP_CATALOG.find((entry) => entry.id === id);
  if (!item) throw new Error(`Item de teste ausente: ${id}`);
  return item;
}

function renderThumbnail(id: string): string {
  return renderToStaticMarkup(
    createElement(ItemThumbnail, { item: catalogItem(id), size: 48 }),
  );
}

function cardPreview(markup: string, itemId: string): string {
  const marker = `data-preview-item="${itemId}"`;
  const start = markup.indexOf(marker);
  if (start < 0) throw new Error(`Card ausente: ${itemId}`);
  const next = markup.indexOf('data-preview-item="', start + marker.length);
  return markup.slice(start, next >= 0 ? next : markup.length);
}

function renderInventory(): string {
  return renderToStaticMarkup(
    createElement(InventoryModal, {
      items: DEFAULT_SHOP_CATALOG,
      ownedItemIds: [AVATAR_ID, HAT_ID, GRIMORIO_ID],
      equippedItemIds: [AVATAR_ID, HAT_ID, GRIMORIO_ID],
      equippedAvatarSpriteId: "avatar-borocoxinha",
      equippedHatSpriteId: "hat-crown",
      equippedHeldSpriteId: "borocoxinha",
      onClose: () => {},
      onEquip: () => {},
      onUnequip: () => {},
    }),
  );
}

describe("Miniaturas isoladas dos cards", () => {
  it("mostra apenas o avatar base no card de avatar", () => {
    const markup = renderThumbnail(AVATAR_ID);

    expect(markup).toContain("player-avatar__base");
    expect(markup).toContain("#e8891f");
    expect(markup).not.toContain("player-avatar__hat");
    expect(markup).not.toContain("player-avatar__held");
    expect(markup).not.toContain("#f2c14e");
  });

  it("mostra apenas o chapéu do card sobre uma base neutra", () => {
    const markup = renderThumbnail(HAT_ID);

    expect(markup).toContain("player-avatar__hat");
    expect(markup).toContain("#f2c14e");
    expect(markup).not.toContain("player-avatar__held");
    expect(markup).not.toContain("#e8891f");
  });

  it("mostra apenas a imagem isolada do grimório", () => {
    const markup = renderThumbnail(GRIMORIO_ID);

    expect(markup).toContain("item-thumb__image");
    expect(markup).not.toContain("player-avatar__base");
    expect(markup).not.toContain("player-avatar__hat");
    expect(markup).not.toContain("player-avatar__held");
  });

  it("mantém o visual atual completo e isola cada card no inventário", () => {
    const markup = renderInventory();
    const firstPreview = markup.indexOf('data-preview-item="');
    const currentVisual = markup.slice(0, firstPreview);

    expect(currentVisual).toContain("Visual atual");
    expect(currentVisual).toContain("#e8891f");
    expect(currentVisual).toContain("#f2c14e");
    expect(currentVisual).toContain("player-avatar__held");

    const avatarCard = cardPreview(markup, AVATAR_ID);
    expect(avatarCard).toContain("player-avatar__base");
    expect(avatarCard).not.toContain("player-avatar__hat");
    expect(avatarCard).not.toContain("player-avatar__held");
    expect(avatarCard).not.toContain("#f2c14e");

    const hatCard = cardPreview(markup, HAT_ID);
    expect(hatCard).toContain("player-avatar__hat");
    expect(hatCard).toContain("#f2c14e");
    expect(hatCard).not.toContain("player-avatar__held");
    expect(hatCard).not.toContain("#e8891f");

    const grimorioCard = cardPreview(markup, GRIMORIO_ID);
    expect(grimorioCard).toContain("item-thumb__image");
    expect(grimorioCard).not.toContain("player-avatar__base");
  });

  it("não mistura o avatar equipado nas miniaturas de chapéu da loja", () => {
    const markup = renderToStaticMarkup(
      createElement(ShopModal, {
        items: DEFAULT_SHOP_CATALOG,
        coins: 1_000,
        ownedItemIds: [AVATAR_ID, HAT_ID],
        equippedItemIds: [AVATAR_ID, HAT_ID],
        onClose: () => {},
        onPurchase: () => {},
        onEquip: () => {},
        onUnequip: () => {},
      }),
    );

    expect(markup).toContain("player-avatar__hat");
    expect(markup).not.toContain("player-avatar__held");
    expect(markup).not.toContain("#e8891f");
  });
});
