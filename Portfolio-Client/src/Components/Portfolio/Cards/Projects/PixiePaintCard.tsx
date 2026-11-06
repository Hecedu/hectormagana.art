import React, { useCallback, useEffect, useRef, useState } from "react";
import { containerStyleGraphic } from "../../../../Styles/LayoutStyles";

export const PIXIE_PAINT_PALETTE = [
  "#ff2975",
  "#ffd319",
  "#00c2ff",
  "#7b61ff",
  "#00f5a0",
  "#ff6f61",
  "#ffb347",
  "#8cffda",
];

export const PIXIE_PAINT_BACKGROUND = "#050505";

/** Each 2x2 tile of the checkerboard repeats every 1.5rem, so one cell is 0.75rem. */
const TILE_REM = 1.5;

export type CheckerColors = [string, string, string, string];

export function pickCheckerColors(random: () => number = Math.random): CheckerColors {
  const pick = () => PIXIE_PAINT_PALETTE[Math.floor(random() * PIXIE_PAINT_PALETTE.length)];
  return [pick(), pick(), pick(), pick()];
}

function rootFontSizePx(): number {
  if (typeof window === "undefined") return 16;
  const size = parseFloat(window.getComputedStyle(document.documentElement).fontSize);
  return Number.isFinite(size) && size > 0 ? size : 16;
}

/**
 * Paints the repeating 2x2 checkerboard onto the canvas. The canvas backing
 * store is scaled by devicePixelRatio so the squares stay crisp on HiDPI
 * screens, and drawing is done in CSS pixels.
 */
export function drawCheckerboard(
  canvas: HTMLCanvasElement,
  colors: CheckerColors,
  cssWidth: number,
  cssHeight: number,
  cellPx: number,
  dpr: number = 1
): void {
  const ctx = canvas.getContext("2d");
  if (!ctx || cssWidth <= 0 || cssHeight <= 0 || cellPx <= 0) return;

  canvas.width = Math.max(1, Math.round(cssWidth * dpr));
  canvas.height = Math.max(1, Math.round(cssHeight * dpr));

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = PIXIE_PAINT_BACKGROUND;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const columns = Math.ceil(cssWidth / cellPx);
  const rows = Math.ceil(cssHeight / cellPx);
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < columns; col++) {
      // Top-left, top-right, bottom-left, bottom-right of each 2x2 tile.
      const index = (row % 2) * 2 + (col % 2);
      ctx.fillStyle = colors[index];
      ctx.fillRect(col * cellPx, row * cellPx, cellPx, cellPx);
    }
  }
}

export default function PixiePaintCard() {
  const pixiePaintLabel = "Visit Pixie Paint";
  const cardRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [colors, setColors] = useState<CheckerColors>(() => pickCheckerColors());

  const paint = useCallback(() => {
    const card = cardRef.current;
    const canvas = canvasRef.current;
    if (!card || !canvas) return;
    // clientWidth/Height exclude the card's border, matching the canvas box.
    const width = card.clientWidth;
    const height = card.clientHeight;
    const cellPx = (TILE_REM / 2) * rootFontSizePx();
    const dpr = typeof window !== "undefined" && window.devicePixelRatio ? window.devicePixelRatio : 1;
    drawCheckerboard(canvas, colors, width, height, cellPx, dpr);
  }, [colors]);

  useEffect(() => {
    paint();
    const card = cardRef.current;
    if (!card) return;

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(() => paint());
      observer.observe(card);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", paint);
    return () => window.removeEventListener("resize", paint);
  }, [paint]);

  const shufflePattern = () => {
    setColors(pickCheckerColors());
  };

  return (
    <div
      ref={cardRef}
      className={`${containerStyleGraphic} pixie-paint-card`}
      style={{ backgroundColor: PIXIE_PAINT_BACKGROUND }}
    >
      <canvas
        ref={canvasRef}
        className="pixie-paint-card__canvas"
        aria-hidden="true"
        data-testid="pixie-paint-canvas"
      />
      <div className="pixie-paint-card__body">
        <div className="pixie-paint-card__half d-flex align-items-center justify-content-center p-4 pixie-paint-logo-panel">
          <img
            className="pixie-paint-logo zoom user-select-none"
            src={require("../../../../Assets/PixiePaintLogo.png")}
            alt="Pixie Paint logo"
            onClick={shufflePattern}
            role="button"
            aria-label="Shuffle Pixie Paint background colors"
          />
        </div>
        <div className="pixie-paint-card__half d-flex flex-column align-items-center justify-content-center bg-black bg-gradient text-center p-4 rounded-0">
          <p className="text-center">
            Web Pixel Art Editor
          </p>
          <p className="lead mb-0 d-flex justify-content-center">
            <a
              className="btn btn-dark btn-lg shadow zoom pixie-paint-cta border border-4 border-white"
              href="https://pixiepaint.hectormagana.art/"
            >
              {pixiePaintLabel.split("").map((char, index) => (
                <span key={index} className="rainbow-letter">
                  {char === " " ? " " : char}
                </span>
              ))}
            </a>
          </p>
        </div>
      </div>
    </div>
  );
}
