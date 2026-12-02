import { describe, expect, it } from "vitest";
import { buildAssetIndex, resolveSpriteAsset } from "../src/content/assetsMap";
import { DEFAULT_SHOP_CATALOG } from "../src/core/data/shopCatalog";
import type { PlayerProgress } from "../src/core/entities/player";
import { createInitialProgress } from "../src/core/entities/player";
import {
  InvalidRoomItemError,
  ShopItemNotOwnedError,
} from "../src/core/errors";
import { GameEngine } from "../src/core/services/GameEngine";
import {
  ROOM_SLOTS,
  listRoomItems,
  roomSlotFor,
  toggleRoomItemIds,
} from "../src/core/services/room";
import {
  buildCatalog,
  FixedClock,
  InMemoryProgressStore,
  SequenceRandom,
  StaticRepository,
} from "./support/fixtures";

async function createEngine(overrides: Partial<PlayerProgress> = {}) {
  const store = new InMemoryProgressStore();
  store.saved = { ...createInitialProgress(3), ...overrides };
  const engine = new GameEngine({
    repository: new StaticRepository(buildCatalog()),
    progressStore: store,
    clock: new FixedClock(),
    random: new SequenceRandom(),
    config: { maxLives: 3 },
  });
  await engine.init();
  return { engine, store };
}

describe("Quartinho — catálogo e assets", () => {
  it("cadastra os móveis da opção A com posições fixas", () => {
    const byId = new Map(DEFAULT_SHOP_CATALOG.map((item) => [item.id, item]));

    expect(byId.get("cadeira-balanco")).toMatchObject({
      price: 350,
      category: "quarto",
      spriteId: "cadeira-balanco",
    });
    expect(byId.get("ventilador")).toMatchObject({
      price: 400,
      category: "quarto",
      spriteId: "ventilador",
    });
    expect(byId.get("garrafinha")).toMatchObject({
      price: 450,
      category: "quarto",
      spriteId: "garrafinha",
    });
    expect(byId.get("arvore")).toMatchObject({
      price: 600,
      category: "quarto",
      spriteId: "arvore",
    });
    expect(byId.get("banco")).toMatchObject({
      price: 250,
      category: "quarto",
      spriteId: "banco",
    });
    expect(byId.get("borocoxinha")?.price).toBe(300);

    for (const id of [
      "cadeira-balanco",
      "ventilador",
      "garrafinha",
      "borocoxinha",
      "arvore",
      "banco",
    ]) {
      expect(ROOM_SLOTS[id]).toBeDefined();
    }
  });

  it("resolve os sprites dos móveis nos assets do projeto", () => {
    const index = buildAssetIndex({
      "../assets/Cadeira de balanço de vime pixel art.png":
        "/assets/cadeira-balanco.png",
      "../assets/Ventilador Pixelado com Adesivos Coloridos.png":
        "/assets/ventilador.png",
      "../assets/Garrafinha Magenta de Super-heroína em Pixel Art.png":
        "/assets/garrafinha.png",
      "../assets/Arvore de Natal Decorada.png": "/assets/arvore.png",
      "../assets/Banquinho Dobrável Amarelo.png": "/assets/banco.png",
    });

    expect(resolveSpriteAsset(index, "cadeira-balanco")).toBe(
      "/assets/cadeira-balanco.png",
    );
    expect(resolveSpriteAsset(index, "ventilador")).toBe(
      "/assets/ventilador.png",
    );
    expect(resolveSpriteAsset(index, "garrafinha")).toBe(
      "/assets/garrafinha.png",
    );
    expect(resolveSpriteAsset(index, "arvore")).toBe("/assets/arvore.png");
    expect(resolveSpriteAsset(index, "banco")).toBe("/assets/banco.png");
  });
});

describe("Quartinho — encaixe automático", () => {
  it("coloca e remove itens possuídos na posição fixa", async () => {
    const { engine } = await createEngine({
      ownedItemIds: ["cadeira-balanco", "ventilador", "garrafinha"],
    });

    engine.toggleRoomItem("cadeira-balanco");
    expect(engine.getPlayer().roomItemIds).toEqual(["cadeira-balanco"]);

    engine.toggleRoomItem("ventilador");
    expect(engine.getPlayer().roomItemIds).toEqual([
      "cadeira-balanco",
      "ventilador",
    ]);

    engine.toggleRoomItem("cadeira-balanco");
    expect(engine.getPlayer().roomItemIds).toEqual(["ventilador"]);
  });

  it("exige posse antes de encaixar", async () => {
    const { engine } = await createEngine();

    expect(() => engine.toggleRoomItem("cadeira-balanco")).toThrow(
      ShopItemNotOwnedError,
    );
  });

  it("rejeita itens sem posição pré-definida no quarto", async () => {
    const { engine } = await createEngine({ ownedItemIds: ["hat-wizard"] });

    expect(() => engine.toggleRoomItem("hat-wizard")).toThrow(
      InvalidRoomItemError,
    );
  });

  it("mantém a posição fixa de cada item", () => {
    expect(roomSlotFor("cadeira-balanco")).toEqual(
      ROOM_SLOTS["cadeira-balanco"],
    );
    expect(roomSlotFor("ventilador").z).toBe(ROOM_SLOTS["ventilador"].z);
    expect(roomSlotFor("item-desconhecido", 0)).toBeDefined();
  });

  it("alterna ids sem duplicar", () => {
    expect(toggleRoomItemIds([], "ventilador")).toEqual(["ventilador"]);
    expect(toggleRoomItemIds(["ventilador"], "ventilador")).toEqual([]);
  });

  it("lista apenas itens possuídos com posição no quarto", () => {
    const items = listRoomItems(
      DEFAULT_SHOP_CATALOG,
      ["cadeira-balanco", "hat-wizard", "borocoxinha"],
      ["cadeira-balanco"],
    );

    expect(items.map((entry) => entry.item.id)).toEqual([
      "borocoxinha",
      "cadeira-balanco",
    ]);
    expect(items[0]?.placed).toBe(false);
    expect(items[1]?.placed).toBe(true);
  });
});

describe("Quartinho — persistência", () => {
  it("persiste os itens ativos entre instâncias da engine", async () => {
    const { engine, store } = await createEngine({
      ownedItemIds: ["cadeira-balanco", "garrafinha"],
    });

    engine.toggleRoomItem("cadeira-balanco");
    engine.toggleRoomItem("garrafinha");

    const reloaded = new GameEngine({
      repository: new StaticRepository(buildCatalog()),
      progressStore: store,
      clock: new FixedClock(),
      random: new SequenceRandom(),
    });
    await reloaded.init();

    expect(reloaded.getPlayer().roomItemIds).toEqual([
      "cadeira-balanco",
      "garrafinha",
    ]);
  });

  it("normaliza saves antigos e filtra itens inválidos do quarto", async () => {
    const legacy = {
      ...createInitialProgress(3),
      ownedItemIds: ["cadeira-balanco", "hat-wizard"],
      roomItemIds: [
        "cadeira-balanco",
        "hat-wizard",
        "nao-existe",
        "cadeira-balanco",
      ],
    } as PlayerProgress;

    const { engine } = await createEngine(legacy);

    expect(engine.getPlayer().roomItemIds).toEqual(["cadeira-balanco"]);
  });
});
