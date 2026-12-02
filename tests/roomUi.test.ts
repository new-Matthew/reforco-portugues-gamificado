import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SHOP_CATALOG } from "../src/core/data/shopCatalog";
import { createInitialProgress } from "../src/core/entities/player";
import { LocalStorageProgressStore } from "../src/infrastructure/persistence/LocalStorageProgressStore";
import {
  QUARTINHO_TIP,
  QuartinhoModal,
} from "../src/ui/room/QuartinhoModal";
import { MapScreen } from "../src/ui/screens/MapScreen";

afterEach(() => {
  vi.unstubAllGlobals();
});

function renderQuartinho(): string {
  return renderToStaticMarkup(
    createElement(QuartinhoModal, {
      items: DEFAULT_SHOP_CATALOG,
      ownedItemIds: [
        "cadeira-balanco",
        "ventilador",
        "garrafinha",
        "arvore",
        "banco",
      ],
      roomItemIds: ["cadeira-balanco", "garrafinha", "arvore", "banco"],
      avatarSpriteId: "avatar-hero",
      hatSpriteId: null,
      heldSpriteId: "borocoxinha",
      onToggleItem: () => {},
      onClose: () => {},
    }),
  );
}

function renderMap(): string {
  return renderToStaticMarkup(
    createElement(MapScreen, {
      courses: [],
      activeCourseId: null,
      nodes: [],
      player: createInitialProgress(3),
      levelInfo: { level: 1, xpIntoLevel: 0, xpForNextLevel: 100 },
      maxLives: 3,
      shopItems: DEFAULT_SHOP_CATALOG,
      unlockedNodeIds: [],
      roomItemIds: [],
      onSelectCourse: () => {},
      onOpenNode: () => {},
      onPlayBonus: () => {},
      onPlayArcade: () => {},
      onPurchaseItem: () => {},
      onEquipItem: () => {},
      onUnequipItem: () => {},
      onToggleRoomItem: () => {},
      onHelp: () => {},
      onReset: () => {},
    }),
  );
}

describe("Quartinho — interface", () => {
  it("abre o quartinho pelo botão na área do aluno", () => {
    expect(renderMap()).toMatch(/quartinho/i);
  });

  it("mostra o cenário, o avatar e os itens nas posições fixas", () => {
    const markup = renderQuartinho();

    expect(markup).toContain("Quartinho");
    expect(markup).toContain("player-avatar");
    expect(markup).toContain('data-room-item="cadeira-balanco"');
    expect(markup).toContain('data-room-item="garrafinha"');
    expect(markup).toContain('data-room-item="arvore"');
    expect(markup).toContain('data-room-item="banco"');
    expect(markup).not.toContain('data-room-item="ventilador"');
    expect(markup).toContain("left:5%");
    expect(markup).toContain("z-index:3");
    expect(markup).toContain("left:40%");
    expect(markup).toContain("z-index:1");
    expect(markup).toContain("left:78%");
    expect(markup).toContain("z-index:4");
  });

  it("lista os itens possuídos com ação de colocar ou guardar", () => {
    const markup = renderQuartinho();

    expect(markup).toContain('data-room-toggle="cadeira-balanco"');
    expect(markup).toContain('data-room-toggle="ventilador"');
    expect(markup).toContain('data-room-toggle="arvore"');
    expect(markup).toContain('data-room-toggle="banco"');
    expect(markup).toContain("Guardar");
    expect(markup).toContain("Colocar");
  });

  it("traz a fala acolhedora da Professora Thaís sem 'visse'", () => {
    const markup = renderQuartinho();

    expect(markup).toContain("aperreio");
    expect(QUARTINHO_TIP.toLowerCase()).not.toContain("visse");
  });
});

describe("Quartinho — persistência no localStorage", () => {
  it("salva e recarrega os itens ativos junto ao estado do jogador", async () => {
    const values = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => {
        values.set(key, value);
      },
      removeItem: (key: string) => {
        values.delete(key);
      },
    });

    const store = new LocalStorageProgressStore();
    const progress = {
      ...createInitialProgress(3),
      roomItemIds: ["cadeira-balanco", "garrafinha"],
    };

    await store.save(progress);
    const loaded = await store.load();

    expect(loaded?.roomItemIds).toEqual(["cadeira-balanco", "garrafinha"]);
    expect(values.get("portugues-apps:progress:v1")).toContain(
      "cadeira-balanco",
    );
  });
});
