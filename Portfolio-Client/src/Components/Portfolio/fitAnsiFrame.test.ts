import { fitAnsiFrame } from "./fitAnsiFrame";

const COLUMNS = 72;
const ROWS = 36;
const STYLESHEET_FONT = 15;

/** A banner whose browser refuses to draw text smaller than `minimumFont`, as Safari can be set to. */
function setUp({ minimumFont = 0, containerWidth = 540, viewportWidth = 629, viewportHeight = 900 } = {}) {
  const container = document.createElement("div");
  const frame = document.createElement("pre");
  container.append(frame);
  document.body.append(container);

  const fontSize = () => Math.max(minimumFont, parseFloat(frame.style.fontSize) || STYLESHEET_FONT);
  const contentWidth = () => COLUMNS * 0.6 * fontSize();
  Object.defineProperty(container, "clientWidth", { configurable: true, value: containerWidth });
  Object.defineProperty(frame, "scrollWidth", { get: () => Math.round(contentWidth()) });
  jest.spyOn(window, "getComputedStyle").mockImplementation((element) => (element === frame
    ? { fontSize: `${fontSize()}px`, lineHeight: `${fontSize() * 1.05}px` }
    : { paddingLeft: "12px", paddingRight: "12px" }) as unknown as CSSStyleDeclaration);
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: viewportWidth });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: viewportHeight });

  const scale = () => parseFloat(frame.style.getPropertyValue("--ansi-scale") || "1");
  return {
    frame,
    fit: (reset = false) => fitAnsiFrame(frame, container, ROWS, reset),
    scale,
    drawnWidth: () => contentWidth() * scale(),
    drawnHeight: () => ROWS * 1.05 * fontSize() * scale(),
    reservedHeight: () => parseFloat(frame.style.minHeight) + (parseFloat(frame.style.marginBottom) || 0),
  };
}

const originalSize = { width: window.innerWidth, height: window.innerHeight };
afterEach(() => {
  jest.restoreAllMocks();
  document.body.innerHTML = "";
  Object.defineProperty(window, "innerWidth", { configurable: true, writable: true, value: originalSize.width });
  Object.defineProperty(window, "innerHeight", { configurable: true, writable: true, value: originalSize.height });
});

test("fits by font size alone when the browser allows it", () => {
  const { frame, fit, scale, drawnWidth } = setUp();
  fit(true);
  expect(drawnWidth()).toBeLessThanOrEqual(516);
  expect(scale()).toBe(1);
  expect(frame).not.toHaveClass("ascii-banner__frame--scaled");
});

test.each([12.17, 14, 24])("scales the frame to fit when text cannot be smaller than %spx", (minimumFont) => {
  const { frame, fit, drawnWidth, drawnHeight, reservedHeight } = setUp({ minimumFont });
  fit(true);
  expect(frame).toHaveClass("ascii-banner__frame--scaled");
  expect(drawnWidth()).toBeLessThanOrEqual(516);
  expect(drawnWidth()).toBeGreaterThan(510);
  // The page below follows the height that is drawn.
  expect(Math.abs(reservedHeight() - drawnHeight())).toBeLessThan(1.5);

  // Nothing moves when later animation frames are checked.
  const drawn = [drawnWidth(), drawnHeight(), reservedHeight()];
  fit();
  fit();
  expect([drawnWidth(), drawnHeight(), reservedHeight()]).toEqual(drawn);
});

test("scales to the height of a small screen too", () => {
  const { fit, drawnHeight } = setUp({ minimumFont: 14, containerWidth: 700, viewportWidth: 590, viewportHeight: 320 });
  fit(true);
  expect(drawnHeight()).toBeLessThanOrEqual(320 - 24);
});

test("stops scaling once there is room", () => {
  const { frame, fit } = setUp({ minimumFont: 14 });
  fit(true);
  expect(frame).toHaveClass("ascii-banner__frame--scaled");
  Object.defineProperty(frame.parentElement, "clientWidth", { value: 900 });
  fit(true);
  expect(frame).not.toHaveClass("ascii-banner__frame--scaled");
  expect(frame.style.marginBottom).toBe("");
});
