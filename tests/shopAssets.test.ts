import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ASSET_INDEX,
  SPRITE_ASSET_FILES,
  resolveSpriteAsset,
} from "../src/content/assetsMap";
import { DEFAULT_SHOP_CATALOG } from "../src/core/data/shopCatalog";
import { createInitialProgress } from "../src/core/entities/player";
import { GameEngine } from "../src/core/services/GameEngine";
import { ROOM_SLOTS } from "../src/core/services/room";
import { LocalStorageProgressStore } from "../src/infrastructure/persistence/LocalStorageProgressStore";
import {
  buildCatalog,
  FixedClock,
  SequenceRandom,
  StaticRepository,
} from "./support/fixtures";



afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Catálogo de assets escaneados", () => {
  it("cadastra a árvore por 600 e o banco por 250 no quartinho", () => {
    const byId = new Map(DEFAULT_SHOP_CATALOG.map((item) => [item.id, item]));

    expect(byId.get("arvore")).toMatchObject({
      id: "arvore",
      price: 600,
      category: "quarto",
      spriteId: "arvore",
    });
    expect(byId.get("arvore")?.name).toContain("Árvore");
    expect(byId.get("banco")).toMatchObject({
      id: "banco",
      price: 250,
      category: "quarto",
      spriteId: "banco",
    });
    expect(byId.get("banco")?.name).toContain("Banco");
  });

  it("mantém ids únicos e todo móvel do quarto com posição fixa", () => {
    const ids = DEFAULT_SHOP_CATALOG.map((item) => item.id);
    expect(new Set(ids).size).toBe(ids.length);

    for (const item of DEFAULT_SHOP_CATALOG) {
      if (item.category !== "quarto") continue;
      expect(ROOM_SLOTS[item.id], item.id).toBeDefined();
      expect(
        resolveSpriteAsset(ASSET_INDEX, item.spriteId),
        item.id,
      ).toBeTruthy();
    }
  });

  it("resolve os novos arquivos via aliases explícitos", () => {
    expect(SPRITE_ASSET_FILES["arvore"]).toBe(
      "Arvore de Natal Decorada.png",
    );
    expect(SPRITE_ASSET_FILES["banco"]).toBe(
      "Banquinho Dobrável Amarelo.png",
    );
    expect(resolveSpriteAsset(ASSET_INDEX, "arvore")).toBeTruthy();
    expect(resolveSpriteAsset(ASSET_INDEX, "banco")).toBeTruthy();
  });

  it("mantém os assets novos registrados no índice de sprites", () => {
    const assetUrls = [
      resolveSpriteAsset(ASSET_INDEX, "arvore"),
      resolveSpriteAsset(ASSET_INDEX, "banco"),
    ];

    for (const url of assetUrls) {
      expect(url).toBeTruthy();
      expect(url).toMatch(/\.png(\?|$)/);
    }
  });
});

describe("Persistência dos novos itens", () => {
  it("salva compra, equipamento e layout do quartinho no localStorage", async () => {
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
    await store.save({ ...createInitialProgress(3), coins: 1_000 });

    const createEngine = (): GameEngine =>
      new GameEngine({
        repository: new StaticRepository(buildCatalog()),
        progressStore: store,
        clock: new FixedClock(),
        random: new SequenceRandom(),
        config: { maxLives: 3 },
      });

    const engine = createEngine();
    await engine.init();

    engine.purchaseItem("arvore");
    engine.purchaseItem("banco");
    engine.purchaseItem("hat-wizard");
    engine.equipItem("hat-wizard");
    engine.toggleRoomItem("arvore");
    engine.toggleRoomItem("banco");

    const raw = values.get("portugues-apps:progress:v1") ?? "";
    expect(raw).toContain("arvore");
    expect(raw).toContain("banco");

    const reloaded = createEngine();
    await reloaded.init();
    const player = reloaded.getPlayer();

    expect(player.ownedItemIds).toEqual(
      expect.arrayContaining(["arvore", "banco", "hat-wizard"]),
    );
    expect(player.equippedItemIds).toContain("hat-wizard");
    expect(player.roomItemIds).toEqual(["arvore", "banco"]);
  });
});
