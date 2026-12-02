import type { ShopItem } from "../entities/shop";

/**
 * Itens que podem ser encaixados no Quartinho. Cada posição é fixa e definida
 * em porcentagem do cenário, com uma camada (`z`) própria para manter o avatar
 * e os objetos bem distribuídos.
 */
export interface RoomSlot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly width: number;
}

export const ROOM_CATEGORY = "quarto";

export const ROOM_SLOTS: Readonly<Record<string, RoomSlot>> = {
  "cadeira-balanco": { x: 5, y: 54, z: 3, width: 25 },
  ventilador: { x: 80, y: 24, z: 4, width: 15 },
  garrafinha: { x: 69, y: 63, z: 5, width: 8 },
  borocoxinha: { x: 27, y: 65, z: 5, width: 15 },
  arvore: { x: 40, y: 3, z: 1, width: 20 },
  banco: { x: 78, y: 50, z: 4, width: 16 },
};

const FALLBACK_SLOTS: readonly RoomSlot[] = [
  { x: 14, y: 60, z: 3, width: 14 },
  { x: 76, y: 46, z: 4, width: 12 },
  { x: 52, y: 68, z: 5, width: 11 },
];

export function isRoomItem(item: ShopItem): boolean {
  return item.category === ROOM_CATEGORY;
}

export function hasRoomSlot(itemId: string): boolean {
  return itemId in ROOM_SLOTS;
}

export function roomSlotFor(itemId: string, fallbackIndex = 0): RoomSlot {
  const slot = ROOM_SLOTS[itemId];
  if (slot) return slot;
  const index =
    ((fallbackIndex % FALLBACK_SLOTS.length) + FALLBACK_SLOTS.length) %
    FALLBACK_SLOTS.length;
  return FALLBACK_SLOTS[index];
}

export function toggleRoomItemIds(
  current: readonly string[],
  itemId: string,
): string[] {
  return current.includes(itemId)
    ? current.filter((id) => id !== itemId)
    : [...current, itemId];
}

export interface RoomListItem {
  readonly item: ShopItem;
  readonly placed: boolean;
}

export function listRoomItems(
  items: readonly ShopItem[],
  ownedItemIds: readonly string[],
  roomItemIds: readonly string[],
): RoomListItem[] {
  const owned = new Set(ownedItemIds);
  const placed = new Set(roomItemIds);
  return items
    .filter((item) => owned.has(item.id) && hasRoomSlot(item.id))
    .map((item) => ({ item, placed: placed.has(item.id) }));
}
