import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import PixiePaintCard, {
  CheckerColors,
  drawCheckerboard,
  pickCheckerColors,
  PIXIE_PAINT_BACKGROUND,
  PIXIE_PAINT_PALETTE,
} from "./PixiePaintCard";

type FillCall = { fillStyle: string; args: number[] };

function mockContext() {
  const calls: FillCall[] = [];
  const ctx: Partial<CanvasRenderingContext2D> & { fillStyle: string } = {
    fillStyle: "",
    setTransform: jest.fn(),
  };
  ctx.fillRect = jest.fn((...args: number[]) => {
    calls.push({ fillStyle: ctx.fillStyle, args });
  }) as unknown as CanvasRenderingContext2D["fillRect"];
  return { ctx: ctx as CanvasRenderingContext2D, calls };
}

let getContextSpy: jest.SpyInstance;
let calls: FillCall[];

beforeEach(() => {
  const mocked = mockContext();
  calls = mocked.calls;
  getContextSpy = jest
    .spyOn(HTMLCanvasElement.prototype, "getContext")
    .mockReturnValue(mocked.ctx as never);
  jest.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(48);
  jest.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(24);
});

afterEach(() => {
  jest.restoreAllMocks();
});

test("pickCheckerColors returns four palette colors", () => {
  const colors = pickCheckerColors(() => 0);
  expect(colors).toEqual([
    PIXIE_PAINT_PALETTE[0],
    PIXIE_PAINT_PALETTE[0],
    PIXIE_PAINT_PALETTE[0],
    PIXIE_PAINT_PALETTE[0],
  ]);
  const last = pickCheckerColors(() => 0.999);
  expect(last.every((c) => c === PIXIE_PAINT_PALETTE[PIXIE_PAINT_PALETTE.length - 1])).toBe(true);
});

test("drawCheckerboard paints a 2x2 repeating tile scaled by devicePixelRatio", () => {
  const canvas = document.createElement("canvas");
  const colors: CheckerColors = ["#aaaaaa", "#bbbbbb", "#cccccc", "#dddddd"];
  drawCheckerboard(canvas, colors, 24, 24, 12, 2);

  expect(canvas.width).toBe(48);
  expect(canvas.height).toBe(48);
  // Background fill followed by four cells.
  expect(calls[0]).toEqual({ fillStyle: PIXIE_PAINT_BACKGROUND, args: [0, 0, 24, 24] });
  expect(calls.slice(1)).toEqual([
    { fillStyle: "#aaaaaa", args: [0, 0, 12, 12] },
    { fillStyle: "#bbbbbb", args: [12, 0, 12, 12] },
    { fillStyle: "#cccccc", args: [0, 12, 12, 12] },
    { fillStyle: "#dddddd", args: [12, 12, 12, 12] },
  ]);
});

test("drawCheckerboard repeats the tile across the full size", () => {
  const canvas = document.createElement("canvas");
  const colors: CheckerColors = ["#a", "#b", "#c", "#d"];
  drawCheckerboard(canvas, colors, 48, 24, 12, 1);
  const cells = calls.slice(1);
  expect(cells).toHaveLength(8);
  expect(cells.map((c) => c.fillStyle)).toEqual(["#a", "#b", "#a", "#b", "#c", "#d", "#c", "#d"]);
});

test("renders the card and paints the canvas with palette colors on mount", () => {
  render(<PixiePaintCard />);

  const link = screen.getByRole("link");
  expect(link).toHaveAttribute("href", "https://pixiepaint.hectormagana.art/");
  expect(link.textContent?.replace(/\u00A0/g, " ")).toBe("Visit Pixie Paint");
  expect(screen.getByTestId("pixie-paint-canvas")).toBeInTheDocument();
  expect(getContextSpy).toHaveBeenCalledWith("2d");

  const cellFills = calls.slice(1);
  expect(cellFills.length).toBeGreaterThan(0);
  cellFills.forEach((call) => {
    expect(PIXIE_PAINT_PALETTE).toContain(call.fillStyle);
  });
});

test("clicking the logo shuffles the colors and repaints", () => {
  const randomSpy = jest.spyOn(Math, "random").mockReturnValue(0);
  render(<PixiePaintCard />);
  const firstPaint = calls.slice(1).map((c) => c.fillStyle);
  expect(new Set(firstPaint)).toEqual(new Set([PIXIE_PAINT_PALETTE[0]]));

  calls.length = 0;
  randomSpy.mockReturnValue(0.5);
  fireEvent.click(screen.getByRole("button", { name: /shuffle pixie paint/i }));

  const secondPaint = calls.slice(1).map((c) => c.fillStyle);
  expect(secondPaint.length).toBeGreaterThan(0);
  expect(new Set(secondPaint)).toEqual(new Set([PIXIE_PAINT_PALETTE[4]]));
});
