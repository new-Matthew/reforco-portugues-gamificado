import type { PixelSprite } from "../pixel/sprites";

export function drawPixelSprite(
  ctx: CanvasRenderingContext2D,
  sprite: PixelSprite,
  x: number,
  y: number,
  scale: number,
): void {
  sprite.rows.forEach((row, rowIndex) => {
    [...row].forEach((char, columnIndex) => {
      const fill = char === "." ? undefined : sprite.palette[char];
      if (!fill) return;
      ctx.fillStyle = fill;
      ctx.fillRect(
        Math.round(x + columnIndex * scale),
        Math.round(y + rowIndex * scale),
        scale,
        scale,
      );
    });
  });
}
