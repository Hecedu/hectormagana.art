import React from "react";
import { fireEvent } from "@testing-library/dom";
import { act, render, screen } from "@testing-library/react";
import AnsiFrameRows from "./AnsiFrameRows";
import AsciiBanner from "./AsciiBanner";
import BbsPageFrame from "../UI/BbsPageFrame";
import { ansiColor, frameText, PROFILE_LINKS, PROFILE_TITLE, renderAnsiBorderCell, renderAnsiFrame, serializeAnsiFrame, styleInk, STYLE_NAMES, STYLE_TICKS, TICK_MS } from "./asciiFrames";

function mockMotionPreference(reduced: boolean) {
  Object.defineProperty(window, "matchMedia", {
    configurable: true,
    // Node 18 ignores a second defineProperty on window unless the property is writable.
    writable: true,
    value: jest.fn().mockImplementation(() => ({
      matches: reduced,
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
    })),
  });
}

let randomSpy: jest.SpyInstance;

beforeEach(() => {
  jest.useFakeTimers();
  mockMotionPreference(false);
  randomSpy = jest.spyOn(Math, "random").mockReturnValue(0.999999);
});

afterEach(() => {
  randomSpy.mockRestore();
  jest.useRealTimers();
});

function toggleControls(modifier: "metaKey" | "ctrlKey" = "metaKey") {
  fireEvent.keyDown(window, { key: "B", code: "KeyB", shiftKey: true, [modifier]: true });
}

function mockBannerBounds(banner: HTMLElement) {
  jest.spyOn(banner, "getBoundingClientRect").mockReturnValue({ top: 100, height: 200 } as DOMRect);
}

test("renders clickable profile links inside the animated frame", () => {
  render(<AsciiBanner />);
  const frame = screen.getByTestId("ansi-frame");
  expect(screen.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://www.linkedin.com/in/hecedu/");
  expect(screen.getByRole("link", { name: "GitHub" })).toHaveAttribute("href", "https://github.com/Hecedu");
  expect(screen.getByRole("link", { name: "Resume" })).toHaveAttribute("href", "https://docs.google.com/document/d/e/2PACX-1vRvf27qHY0aa3-MtCL6QHPSe5C0iK7vxqAEGT7xALxI_SNLoWf7LSVp_xulV3VpIB8JMiwzpg9ZpB0d/pub");
  expect(frame.querySelectorAll("a")).toHaveLength(3);
  frame.querySelectorAll("a").forEach((link) => expect(link).toHaveStyle({ color: "var(--bbs-ink)" }));
  expect(frame.textContent).toMatch(/Héctor Magaña[^\n]*\n[^\n]*Software Engineer[^\n]*\n[^\n]*LinkedIn  GitHub  Resume/);
  expect(Array.from(frame.querySelectorAll("span")).find((span) => span.textContent === "Héctor Magaña"))
    .toHaveStyle({ fontWeight: "700" });
});

test("uses denser character grids as the viewport grows", () => {
  const widthDescriptor = Object.getOwnPropertyDescriptor(window, "innerWidth");
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
  try {
    render(<AsciiBanner />);
    const frame = screen.getByTestId("ansi-frame");
    for (const [viewportWidth, columns] of [[390, 40], [900, 72], [1440, 120]]) {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: viewportWidth });
      fireEvent.resize(window);
      expect(frame.textContent!.split("\n").every((row) => row.length === columns)).toBe(true);
      expect(frame.textContent).toContain("Héctor Magaña");
    }
  } finally {
    if (widthDescriptor) Object.defineProperty(window, "innerWidth", widthDescriptor);
  }
});

test("gives the default name full-height lettering in the denser mobile grid", () => {
  const frame = renderAnsiFrame(0, "Héctor Magaña", 20, 40);
  expect(frame).toHaveLength(35);
  expect(frame.every((row) => row.length === 40)).toBe(true);
  expect(frameText(frame)).toContain("Héctor Magaña");
});

test("opens the name prompt only from the upper half of the card without intercepting links or controls", () => {
  render(<AsciiBanner />);
  const banner = screen.getByRole("region", { name: "Animated ANSI name banner" });
  mockBannerBounds(banner);
  expect(screen.queryByRole("button", { name: /You think this looks cool/ })).not.toBeInTheDocument();

  const link = screen.getByRole("link", { name: "GitHub" });
  link.addEventListener("click", (event) => event.preventDefault(), { once: true });
  fireEvent.click(link, { clientY: 150 });
  fireEvent.keyDown(link, { key: "Enter" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  toggleControls();
  fireEvent.click(screen.getByRole("button", { name: "Pacman" }));
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  fireEvent.click(banner, { clientY: 250 });
  fireEvent.click(banner, { clientY: 200 });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();

  fireEvent.click(banner, { clientY: 150 });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close name dialog" }));

  banner.focus();
  fireEvent.keyDown(banner, { key: "Enter" });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Close name dialog" }));

  fireEvent.keyDown(banner, { key: " " });
  expect(screen.getByRole("dialog")).toBeInTheDocument();
});

test("keeps the title and then the links immediately below the name and inside every border", () => {
  for (const columns of [40, 72, 120]) {
    for (let style = 0; style < STYLE_NAMES.length; style += 1) {
      const frame = renderAnsiFrame(style, "Héctor Magaña", 20, columns);
      const rows = frame.map((row) => row.map(({ char }) => char).join(""));
      const nameRow = rows.findIndex((row) => row.includes("Héctor Magaña"));
      expect(nameRow).toBeGreaterThan(0);
      expect(rows[nameRow + 1].slice(1, -1).trim()).toBe(PROFILE_TITLE);
      expect(rows[nameRow + 2]).toContain("LinkedIn  GitHub  Resume");
      expect(frame[nameRow + 2][0].char).not.toBe(" ");
      expect(frame[nameRow + 2][columns - 1].char).not.toBe(" ");
    }
  }
});

test("keeps names and links in a compact footer at every width and style", () => {
  for (const columns of [40, 72, 120]) {
    for (const name of ["Héctor Magaña", "A longer name that wraps across lines"]) {
      const chars = Array.from(name);
      const expectedLines: string[] = [];
      for (let offset = 0; offset < chars.length; offset += columns - 4) {
        expectedLines.push(chars.slice(offset, offset + columns - 4).join(""));
      }

      for (let style = 0; style < STYLE_NAMES.length; style += 1) {
        const rows = renderAnsiFrame(style, name, 20, columns).map((row) => row.map(({ char }) => char).join(""));
        const nameTop = rows.length - expectedLines.length - 4;
        expect(rows.slice(nameTop, nameTop + expectedLines.length).map((row) => row.slice(1, -1).trim()))
          .toEqual(expectedLines);
        expect(rows[rows.length - 4].slice(1, -1).trim()).toBe(PROFILE_TITLE);
        expect(rows[rows.length - 3]).toContain("LinkedIn  GitHub  Resume");
        expect(rows[rows.length - 2].slice(1, -1).trim()).toBe("");
      }
    }
  }
});

test("keeps the frame height constant while animation styles rotate", () => {
  for (const columns of [40, 72, 120]) {
    for (const name of ["Héctor Magaña", "ABCDEFGHIJKLMNOPQRST", "A longer name that wraps across lines"]) {
      const heights = STYLE_NAMES.map((_, style) => renderAnsiFrame(style, name, 20, columns).length);
      expect(new Set(heights).size).toBe(1);
    }
  }
});

test("reserves the same rendered frame height after switching styles", () => {
  render(<AsciiBanner />);
  const frame = screen.getByTestId("ansi-frame");
  const reservedHeight = frame.style.minHeight;
  expect(reservedHeight).toMatch(/^\d+px$/);

  toggleControls();
  fireEvent.click(screen.getByRole("button", { name: "Pacman" }));
  expect(frame.style.minHeight).toBe(reservedHeight);
});

test("refits the frame once the bundled font replaces a wider fallback", () => {
  const fonts = new EventTarget();
  Object.defineProperty(document, "fonts", { configurable: true, value: fonts });
  try {
    const { container, unmount } = render(<AsciiBanner />);
    const frame = screen.getByTestId("ansi-frame") as HTMLPreElement;
    const inner = container.querySelector(".ascii-banner__inner") as HTMLDivElement;
    inner.style.padding = "0px";
    let contentWidth = 600;
    Object.defineProperty(inner, "clientWidth", { configurable: true, value: 302 });
    Object.defineProperty(frame, "scrollWidth", { configurable: true, get: () => contentWidth });
    fireEvent.resize(window);
    expect(frame.style.fontSize).not.toBe("");

    contentWidth = 300;
    fonts.dispatchEvent(new Event("loadingdone"));
    expect(frame.style.fontSize).toBe("");

    const removeListener = jest.spyOn(fonts, "removeEventListener");
    unmount();
    expect(removeListener).toHaveBeenCalledWith("loadingdone", expect.any(Function));
  } finally {
    Reflect.deleteProperty(document, "fonts");
  }
});

test("scales reserved frame height with the fitted font on narrow screens", () => {
  const { container } = render(<AsciiBanner />);
  const frame = screen.getByTestId("ansi-frame") as HTMLPreElement;
  const inner = container.querySelector(".ascii-banner__inner") as HTMLDivElement;
  const rows = frame.textContent!.split("\n").length;
  let containerWidth = 320;
  Object.defineProperty(inner, "clientWidth", { configurable: true, get: () => containerWidth });
  Object.defineProperty(frame, "scrollWidth", {
    configurable: true,
    get: () => 600 * parseFloat(frame.style.fontSize || "24") / 24,
  });
  const originalGetComputedStyle = window.getComputedStyle.bind(window);
  const computedStyle = jest.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    if (element === inner) return { paddingLeft: "12px", paddingRight: "12px" } as CSSStyleDeclaration;
    if (element === frame) {
      const fontSize = parseFloat(frame.style.fontSize || "24");
      return { fontSize: `${fontSize}px`, lineHeight: `${fontSize * 1.05}px` } as CSSStyleDeclaration;
    }
    return originalGetComputedStyle(element);
  });

  try {
    fireEvent.resize(window);
    const widerHeight = parseFloat(frame.style.minHeight);
    expect(widerHeight).toBe(Math.ceil(rows * 24 * 294 / 600 * 1.05));

    containerWidth = 220;
    fireEvent.resize(window);
    expect(parseFloat(frame.style.minHeight)).toBe(Math.ceil(rows * 24 * 194 / 600 * 1.05));
    expect(parseFloat(frame.style.minHeight)).toBeLessThan(widerHeight);
  } finally {
    computedStyle.mockRestore();
  }
});

test("fits the mobile frame above the visible viewport bottom", () => {
  const widthDescriptor = Object.getOwnPropertyDescriptor(window, "innerWidth");
  const viewportDescriptor = Object.getOwnPropertyDescriptor(window, "visualViewport");
  let visibleHeight = 560;
  const viewport = document.createElement("div");
  Object.defineProperty(viewport, "height", { get: () => visibleHeight });
  Object.defineProperty(window, "visualViewport", { configurable: true, value: viewport });
  Object.defineProperty(window, "innerWidth", { configurable: true, value: 390 });
  const { container } = render(<AsciiBanner />);
  const frame = screen.getByTestId("ansi-frame") as HTMLPreElement;
  const inner = container.querySelector(".ascii-banner__inner") as HTMLDivElement;
  Object.defineProperty(inner, "clientWidth", { configurable: true, value: 390 });
  jest.spyOn(frame, "getBoundingClientRect").mockReturnValue({ top: 80 } as DOMRect);
  const originalGetComputedStyle = window.getComputedStyle.bind(window);
  const computedStyle = jest.spyOn(window, "getComputedStyle").mockImplementation((element) => {
    if (element === inner) return { paddingLeft: "0px", paddingRight: "0px" } as CSSStyleDeclaration;
    if (element === frame) {
      const fontSize = parseFloat(frame.style.fontSize || "24");
      return { fontSize: `${fontSize}px`, lineHeight: `${fontSize * 1.05}px` } as CSSStyleDeclaration;
    }
    return originalGetComputedStyle(element);
  });

  try {
    fireEvent.resize(window);
    expect(parseFloat(frame.style.fontSize)).toBeLessThan(24);
    expect(parseFloat(frame.style.minHeight)).toBeLessThanOrEqual(560 - 80 - 24 + 1);

    visibleHeight = 480;
    fireEvent.resize(viewport);
    expect(parseFloat(frame.style.minHeight)).toBeLessThanOrEqual(visibleHeight - 80 - 24 + 1);

    Object.defineProperty(window, "innerWidth", { configurable: true, value: 1024 });
    fireEvent.resize(window);
    expect(frame.style.fontSize).toBe("");
    expect(parseFloat(frame.style.minHeight)).toBeLessThanOrEqual(
      Math.ceil(frame.textContent!.split("\n").length * 24 * 1.05) + 1
    );
  } finally {
    computedStyle.mockRestore();
    if (widthDescriptor) Object.defineProperty(window, "innerWidth", widthDescriptor);
    if (viewportDescriptor) Object.defineProperty(window, "visualViewport", viewportDescriptor);
    else Reflect.deleteProperty(window, "visualViewport");
  }
});

test("hides controls until the keyboard shortcut and restores focus when closed", () => {
  render(<AsciiBanner />);
  const banner = screen.getByRole("region", { name: "Animated ANSI name banner" });
  banner.focus();
  expect(screen.queryByRole("group", { name: "Animation style" })).not.toBeInTheDocument();
  expect(screen.queryByRole("button", { name: "Pause animations" })).not.toBeInTheDocument();

  fireEvent.keyDown(window, { key: "B", code: "KeyB", metaKey: true });
  expect(screen.queryByRole("group", { name: "Animation style" })).not.toBeInTheDocument();
  toggleControls();
  expect(screen.getByRole("button", { name: "Chromatic frame" })).toHaveFocus();
  expect(screen.getByRole("button", { name: "Pause animations" })).toBeInTheDocument();
  toggleControls();
  expect(screen.queryByRole("group", { name: "Animation style" })).not.toBeInTheDocument();
  expect(banner).toHaveFocus();

  toggleControls("ctrlKey");
  expect(screen.getByRole("group", { name: "Animation style" })).toBeInTheDocument();
  toggleControls("ctrlKey");
  expect(screen.queryByRole("button", { name: "Pause animations" })).not.toBeInTheDocument();
});

test("offers all twenty-three styles and rotates them every nine seconds", () => {
  render(<AsciiBanner />);

  const styles = ["Chromatic frame", "Dissolve mosaic", "Clock sweep", "Prismatic wave", "Rising flames", "Gem Glow", "Matrix", "Snow Fall", "Autumn Leaves", "The Cosmos", "Space Invaders", "Pacman", "Thunder Storm", "Pendulum", "Mayan Ruins", "Candles in the dark", "Earth globe", "Utah Arches", "Golden Gate", "Empire State", "Oahu Sunset", "Salvadorean Vista", "Leonida Vice"];
  expect(STYLE_NAMES).toEqual(styles);
  toggleControls();
  styles.forEach((style) => expect(screen.getByRole("button", { name: style })).toBeInTheDocument());
  expect(screen.getByRole("heading", { name: "Héctor Magaña" })).toBeInTheDocument();

  act(() => jest.advanceTimersByTime(9000));
  expect(screen.getByRole("button", { name: "Dissolve mosaic" })).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(screen.getByRole("button", { name: "Pause animations" }));
  act(() => jest.advanceTimersByTime(12000));
  expect(screen.getByRole("button", { name: "Dissolve mosaic" })).toHaveAttribute("aria-pressed", "true");

  fireEvent.click(screen.getByRole("button", { name: "Play animations" }));
  fireEvent.click(screen.getByRole("button", { name: "Leonida Vice" }));
  expect(screen.getByRole("button", { name: "Leonida Vice" })).toHaveAttribute("aria-pressed", "true");
  act(() => jest.advanceTimersByTime(9000));
  expect(screen.getByRole("button", { name: "Chromatic frame" })).toHaveAttribute("aria-pressed", "true");
});

test("shuffles every style once on each page entry and follows the new order", () => {
  randomSpy.mockReturnValue(0);
  const firstVisit = render(<AsciiBanner />);
  toggleControls();
  const orderedStyles = () => Array.from(screen.getByRole("group", { name: "Animation style" }).querySelectorAll("button"))
    .map((button) => button.textContent);

  expect(orderedStyles()).toEqual([...STYLE_NAMES.slice(1), STYLE_NAMES[0]]);
  expect(screen.getByRole("button", { name: "Dissolve mosaic" })).toHaveAttribute("aria-pressed", "true");
  act(() => jest.advanceTimersByTime(9000));
  expect(screen.getByRole("button", { name: "Clock sweep" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "Chromatic frame" }));
  act(() => jest.advanceTimersByTime(9000));
  expect(screen.getByRole("button", { name: "Dissolve mosaic" })).toHaveAttribute("aria-pressed", "true");

  firstVisit.unmount();
  randomSpy.mockReturnValue(0.999999);
  render(<AsciiBanner />);
  toggleControls();
  expect(orderedStyles()).toEqual([...STYLE_NAMES]);
  expect(screen.getByRole("button", { name: "Chromatic frame" })).toHaveAttribute("aria-pressed", "true");
});

test("pausing freezes the current text animation frame", () => {
  render(<AsciiBanner />);
  act(() => jest.advanceTimersByTime(1200));
  const frame = screen.getByTestId("ansi-frame");
  const partialName = frame.textContent;
  expect(partialName).toContain("Héctor Magaña");
  toggleControls();
  fireEvent.click(screen.getByRole("button", { name: "Pause animations" }));
  act(() => jest.advanceTimersByTime(2500));
  expect(frame.textContent).toBe(partialName);
});

test("all styles move character shapes and keep the exact name visible", () => {
  for (const columns of [40, 72, 120]) {
    for (let style = 0; style < STYLE_NAMES.length; style += 1) {
      const frames = [0, 6, 12, 30, 45, 90, 150, 179]
        .map((tick) => renderAnsiFrame(style, "Héctor Magaña", tick, columns));
      frames.forEach((frame) => {
        frame.forEach((row) => expect(row).toHaveLength(columns));
        expect(frameText(frame)).toContain("Héctor Magaña");
        const artwork = PROFILE_LINKS.reduce((text, link) => text.replace(link.label, ""),
          frameText(frame).replace("Héctor Magaña", "").replace(PROFILE_TITLE, ""));
        expect(artwork).not.toMatch(/[A-Za-z]/);
      });
      expect(frameText(frames[0])).not.toBe(frameText(frames[3]));
      expect(frameText(frames[3])).not.toBe(frameText(frames[4]));
      expect(frameText(frames[6])).not.toBe(frameText(frames[7]));
      expect(renderAnsiFrame(style, "Héctor Magaña", 0, columns, true))
        .toEqual(renderAnsiFrame(style, "Héctor Magaña", 120, columns, true));
    }
  }
});

test("each scene has its own moving border with stable corners", () => {
  const border = (style: number, tick: number, columns: number) => {
    const frame = renderAnsiFrame(style, "Héctor Magaña", tick, columns);
    const last = frame.length - 1;
    expect([frame[0][0].char, frame[0][columns - 1].char, frame[last][0].char, frame[last][columns - 1].char])
      .toEqual(["╔", "╗", "╚", "╝"]);
    return [...frame[0], ...frame.slice(1, -1).flatMap((row) => [row[0], row[columns - 1]]), ...frame[last]]
      .map(({ char, fg, bg }) => `${char}:${fg}:${bg}`).join("|");
  };

  for (const columns of [40, 72, 120]) {
    const signatures = STYLE_NAMES.map((_, style) => {
      const initial = border(style, 0, columns);
      expect(border(style, 20, columns)).not.toBe(initial);
      expect(border(style, 60, columns)).not.toBe(initial);
      return border(style, 20, columns);
    });
    expect(new Set(signatures).size).toBe(STYLE_NAMES.length);
  }
});

test("Matrix border stays green throughout its animation", () => {
  for (const columns of [40, 72, 120]) {
    for (let tick = 0; tick < 180; tick += 1) {
      const frame = renderAnsiFrame(6, "Héctor Magaña", tick, columns);
      const border = [...frame[0], ...frame.slice(1, -1).flatMap((row) => [row[0], row[columns - 1]]), ...frame[frame.length - 1]];
      expect(border.every(({ fg }) => [28, 46, 82, 118].includes(fg))).toBe(true);
    }
  }
});

test("new themes have distinct terminal glyph compositions", () => {
  const samples = [20, 45, 70].map((tick) =>
    [5, 6, 7, 8, 9].map((style) => frameText(renderAnsiFrame(style, "Héctor Magaña", tick, 96)))
  );
  expect(samples.some((frames) => /[◆◇]/.test(frames[0]))).toBe(true);
  expect(samples.some((frames) => /[01┊¦]/.test(frames[1]))).toBe(true);
  expect(samples.some((frames) => /[✳▄]/.test(frames[2]))).toBe(true);
  expect(samples.some((frames) => /[◆◇╱╲]/.test(frames[3]))).toBe(true);
  expect(samples.some((frames) => /[✦+*]/.test(frames[4]))).toBe(true);
});

test("Clock sweep, Gem Glow, and The Cosmos reach the rows above the footer", () => {
  for (const columns of [40, 72, 120]) {
    for (const style of [2, 5, 9]) {
      for (const tick of [0, 20, 45, 70]) {
        const frame = renderAnsiFrame(style, "Héctor Magaña", tick, columns);
        const lowerArtwork = frame.slice(frame.length - 9, frame.length - 5)
          .flatMap((row) => row.slice(1, -1));
        expect(lowerArtwork.some(({ char }) => char !== " ")).toBe(true);
      }
    }
  }
});

test("Gem Glow keeps animated sparkles around the larger lettering", () => {
  for (const columns of [40, 72, 120]) {
    const frames = [0, 20, 45, 70].map((tick) => renderAnsiFrame(5, "Héctor Magaña", tick, columns));
    expect(new Set(frames.map(frameText)).size).toBeGreaterThan(1);
    for (const frame of frames) {
      const middleArtwork = frame.slice(2, frame.length - 5)
        .flatMap((row) => row.slice(1, -1));
      expect(middleArtwork.some(({ char }) => char === "◇" || char === "·")).toBe(true);
    }
  }
});

test("Snow Fall mountains and ground stay fixed while snow moves", () => {
  for (const columns of [40, 72, 120]) {
    const initial = renderAnsiFrame(7, "Héctor Magaña", 0, columns);
    const nameRow = initial.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
    const mountainCells: { x: number; y: number }[] = [];
    for (let y = nameRow - 7; y < nameRow - 1; y += 1) {
      for (let x = 2; x < columns - 2; x += 1) {
        if (/[▲╱╲▓]/.test(initial[y][x].char)) mountainCells.push({ x, y });
      }
    }
    expect(mountainCells.length).toBeGreaterThan(columns);
    for (const tick of [20, 60, 120, 179]) {
      const frame = renderAnsiFrame(7, "Héctor Magaña", tick, columns);
      mountainCells.forEach(({ x, y }) => expect(frame[y][x]).toEqual(initial[y][x]));
      expect(frame[frame.length - 1]).toEqual(initial[initial.length - 1]);
      expect(frameText(frame)).not.toBe(frameText(initial));
    }
  }
});

test("arcade and scenic themes draw recognizable moving silhouettes", () => {
  const frames = [0, 20, 45, 70].map((tick) =>
    [10, 11, 12, 13, 14, 15, 16].map((style) => frameText(renderAnsiFrame(style, "Héctor Magaña", tick, 96)))
  );
  expect(frames.some((row) => /[▲↑]/.test(row[0]))).toBe(true);
  expect(frames.some((row) => /[◕║]/.test(row[1]))).toBe(true);
  expect(frames.some((row) => /[╱╲]/.test(row[2]))).toBe(true);
  expect(frames.some((row) => /[◉◯┬]/.test(row[3]))).toBe(true);
  expect(frames.some((row) => /[▦▟]/.test(row[4]))).toBe(true);
  expect(frames.some((row) => /[▐▌♠]/.test(row[5]))).toBe(true);
  expect(frames.some((row) => /◌/.test(row[6]))).toBe(true);
  for (let style = 10; style < 17; style += 1) {
    expect(frames[0][style - 10]).not.toBe(frames[1][style - 10]);
  }
});

test("Space Invaders keeps white enemies above the white player ship", () => {
  for (const columns of [40, 72, 120]) {
    for (let tick = 0; tick < 180; tick += 1) {
      const frame = renderAnsiFrame(10, "Héctor Magaña", tick, columns);
      const nameRow = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
      const shipX = Math.round((columns - 1) / 2 + Math.sin(tick * 0.07) * columns * 0.27);
      const craft = (y: number) => frame[y].map((cell, x) => ({ ...cell, x }))
        .filter(({ char }) => /[▲▄█]/.test(char));
      const player = [...craft(nameRow - 4), ...craft(nameRow - 3)];
      expect(player).toHaveLength(6);
      expect(player.every(({ x, fg }) => x >= shipX - 2 && x <= shipX + 2 && fg === 231)).toBe(true);
      const enemyRows = columns < 56 ? [nameRow - 8] : [2, nameRow - 8];
      const enemies = enemyRows.flatMap((y) => [y, y + 1, y + 2].flatMap(craft));
      expect(enemies.length).toBeGreaterThan(0);
      expect(enemies.every(({ fg }) => fg === 231)).toBe(true);
    }
  }
});

test("Pacman and the ghost fully exit before reversing their chase offscreen", () => {
  for (const columns of [40, 72, 120]) {
    const actors = (tick: number) => {
      const frame = renderAnsiFrame(11, "Héctor Magaña", tick, columns);
      const nameRow = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
      const laneY = nameRow - 7;
      const cells = frame.slice(laneY, laneY + 5).flatMap((row, dy) =>
        row.slice(1, -1).map((cell, x) => ({ ...cell, x: x + 1, y: laneY + dy })));
      const pac = cells.filter(({ fg }) => fg === 226);
      const ghostColor = Math.floor(tick / 80) % 2 === 0 ? 21 : 39;
      const ghost = cells.filter(({ fg }) => fg === ghostColor);
      const eyes = cells.filter(({ char, fg }) => char === "◉" && fg === 231);
      return { pac, ghost, eyes, laneY };
    };
    for (const tick of [0, 79, 80, 159, 160]) {
      const { pac, ghost, eyes } = actors(tick);
      expect([...pac, ...ghost, ...eyes]).toHaveLength(0);
      expect(frameText(renderAnsiFrame(11, "Héctor Magaña", tick, columns))).not.toMatch(/[◕◉]/);
    }
    for (const runStart of [0, 80]) {
      const entering = Array.from({ length: 20 }, (_, offset) => actors(runStart + offset))
        .find(({ pac, ghost }) => pac.length + ghost.length > 0);
      expect(entering).toBeDefined();
      expect(Math.max(...[...entering!.pac, ...entering!.ghost].map(({ x }) => x))).toBeLessThanOrEqual(2);
      const leaving = Array.from({ length: 20 }, (_, offset) => actors(runStart + 60 + offset))
        .filter(({ pac, ghost }) => pac.length + ghost.length > 0).pop();
      expect(leaving).toBeDefined();
      expect(Math.min(...[...leaving!.pac, ...leaving!.ghost].map(({ x }) => x))).toBeGreaterThanOrEqual(columns - 3);
    }
    for (const [start, end] of [[30, 45], [110, 125]]) {
      let previous: { pacX: number; ghostX: number } | null = null;
      for (let tick = start; tick <= end; tick += 1) {
        const { pac, ghost, eyes, laneY } = actors(tick);
        expect(pac.length).toBeGreaterThan(0);
        expect(ghost.length).toBeGreaterThan(0);
        expect(eyes).toHaveLength(2);
        expect(eyes.every(({ y }) => y === laneY + 2)).toBe(true);
        const pacX = Math.min(...pac.map(({ x }) => x));
        const ghostX = Math.min(...ghost.map(({ x }) => x));
        if (start === 30) expect(Math.max(...pac.map(({ x }) => x))).toBeLessThan(ghostX);
        else expect(Math.max(...ghost.map(({ x }) => x))).toBeLessThan(pacX);
        if (previous) expect(pacX - previous.pacX).toBe(ghostX - previous.ghostX);
        previous = { pacX, ghostX };
      }
    }
  }
});

test("Pacman has an opening mouth and the ghost has white eyes and scalloped feet", () => {
  for (const columns of [30, 96]) {
    const scene = (tick: number) => {
      const frame = renderAnsiFrame(11, "Héctor Magaña", tick, columns);
      const nameRow = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
      const laneY = nameRow - 7;
      const pacX = frame[laneY + 1].findIndex(({ fg }, x) => x > 0 && x < columns - 1 && fg === 226);
      const ghostColor = tick < 80 ? 21 : 39;
      const ghostX = frame[laneY + 1].findIndex(({ fg }) => fg === ghostColor);
      return { frame, laneY, pacX, ghostX, ghostColor };
    };
    const open = scene(36);
    const closed = scene(33);
    expect(open.frame[open.laneY][open.pacX].char).toBe(" ");
    expect(open.frame[open.laneY + 2][open.pacX + 4].char).toBe(" ");
    expect(closed.frame[closed.laneY + 2][closed.pacX + 4].char).toBe("█");
    for (const tick of [36, 116]) {
      const { frame, laneY, ghostX, ghostColor } = scene(tick);
      expect(frame[laneY + 4].slice(ghostX, ghostX + 6).map(({ char }) => char).join("").trimEnd()).toBe("▀ ▀ ▀");
      expect(frame[laneY + 2].slice(ghostX + 2, ghostX + 4)
        .every(({ char, fg, bg }) => char === "◉" && fg === 231 && bg === ghostColor)).toBe(true);
    }
  }
});

test("Pacman background keeps its blue maze and yellow pellets at every width", () => {
  for (const columns of [40, 72, 120]) {
    const frame = renderAnsiFrame(11, "Héctor Magaña", 20, columns);
    const nameRow = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
    const maze = frame.flatMap((row, y) => row.map(({ fg, char }, x) => fg === 27 ? `${x}:${y}:${char}` : null)
      .filter((cell): cell is string => cell !== null));
    const pellets = frame.flatMap((row, y) => row.map(({ fg, char }, x) => fg === 226 && char === "●" ? `${x}:${y}` : null)
      .filter((cell): cell is string => cell !== null));
    expect(maze.length).toBeGreaterThan(columns);
    expect(maze.some((cell) => cell.endsWith(":╔"))).toBe(true);
    expect(frame[nameRow - 2].slice(2, -2).filter(({ fg }) => fg === 27).length).toBeGreaterThanOrEqual(columns - 6);
    expect(pellets.length).toBeGreaterThan(2);
    const mazeTop = frame.findIndex((row) => row.some(({ char, fg }) => char === "╔" && fg === 27));
    const mazeLeft = frame[mazeTop].findIndex(({ char, fg }) => char === "╔" && fg === 27);
    const mazeRight = frame[mazeTop].findIndex(({ char, fg }) => char === "╗" && fg === 27);
    const mazeBottom = frame.findIndex((row, y) => y > mazeTop && row[mazeLeft].char === "╚" && row[mazeLeft].fg === 27);
    for (const tick of [0, 60, 80, 159]) {
      const next = renderAnsiFrame(11, "Héctor Magaña", tick, columns);
      expect(next.slice(mazeTop + 1, mazeBottom).flatMap((row) => row.slice(mazeLeft + 1, mazeRight))
        .every(({ char }) => char !== "●")).toBe(true);
      expect(next.flatMap((row, y) => row.map(({ fg, char }, x) => fg === 27 ? `${x}:${y}:${char}` : null)
        .filter((cell): cell is string => cell !== null))).toEqual(maze);
      expect(next.flatMap((row, y) => row.map(({ fg, char }, x) => fg === 226 && char === "●" ? `${x}:${y}` : null)
        .filter((cell): cell is string => cell !== null))).toEqual(pellets);
      expect([...next[0], ...next[next.length - 1]].every(({ fg }) => fg === 220 || fg === 226)).toBe(true);
    }
  }
});

test("new scenes retain their signature artwork in the narrow layout", () => {
  const mobile = [10, 11, 12, 13, 14, 15, 16]
    .map((style) => frameText(renderAnsiFrame(style, "Héctor Magaña", 20, 30)));
  [/[▄]█▄/, /▄██/, /▄▄/, /◉/, /▟/, /▐█▌/, /◌/]
    .forEach((shape, index) => expect(mobile[index]).toMatch(shape));
});

test("landmark themes keep their recognizable, moving subjects at every width", () => {
  const first = STYLE_NAMES.indexOf("Utah Arches");
  expect(STYLE_NAMES.slice(first)).toEqual(["Utah Arches", "Golden Gate", "Empire State", "Oahu Sunset", "Salvadorean Vista", "Leonida Vice"]);
  // One cell that only that scene's subject paints: [glyph, color].
  const subjects: [string, number][] = [
    ["▓", 222], // sunlit sandstone on an arch
    ["╲", 166], // the bridge's main cable
    ["│", 110], // the tower's spire
    ["▀", 28], // palm fronds on the beach
    ["▲", 70], // El Picacho's summit
    ["●", 51], // the car's wheels
  ];
  for (const columns of [30, 40, 72, 120]) {
    subjects.forEach(([char, fg], index) => {
      const frames = [20, 45, 90].map((tick) => renderAnsiFrame(first + index, "Héctor Magaña", tick, columns));
      expect(frames.some((frame) => frame.flat().some((cell) => cell.char === char && cell.fg === fg))).toBe(true);
      expect(frameText(frames[0])).not.toBe(frameText(frames[1]));
    });
  }
});

test("Utah Arches draws Delicate Arch with its flat cap, pinched left leg, and massive right leg", () => {
  const quarters: Record<string, number> = { "▘": 1, "▝": 1, "▖": 1, "▗": 1, "▌": 2, "▐": 2, "▞": 2, "▚": 2, "▄": 2, "▛": 3, "▜": 3, "▙": 3, "▟": 3, "▓": 4, "█": 4 };
  for (const [columns, rise] of [[40, 8], [72, 8], [120, 10]]) {
    const frame = renderAnsiFrame(STYLE_NAMES.indexOf("Utah Arches"), "Héctor Magaña", 60, columns);
    const ground = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña")) - 2;
    // The filled quarters of each separate piece of rock in a row, `down` being 0 at the top of the arch and 1 at its foot.
    const pieces = (down: number) => {
      const found: number[] = [];
      let inRock = false;
      frame[ground - rise + Math.floor(down * rise)].slice(2, columns === 40 ? 38 : 30).forEach(({ char, bg }) => {
        const filled = char === "▀" && bg ? 4 : char === "▀" ? 2 : quarters[char] ?? 0;
        if (filled && !inRock) found.push(0);
        if (filled) found[found.length - 1] += filled;
        inRock = filled > 0;
      });
      return found;
    };
    expect(pieces(0)[0]).toBeGreaterThanOrEqual(6 * 4);
    const [waist, rightOfWaist] = pieces(0.57);
    const [bulge, rightOfBulge] = pieces(0.76);
    expect(waist).toBeLessThan(bulge);
    expect(rightOfWaist).toBeGreaterThan(waist * 2);
    expect(rightOfBulge).toBeGreaterThan(rightOfWaist);
  }
});

test("Leonida Vice has a round, symmetrical sun whose slits slide toward the road", () => {
  for (const columns of [40, 72, 120]) {
    const sunRows = (tick: number) => {
      const frame = renderAnsiFrame(STYLE_NAMES.indexOf("Leonida Vice"), "Héctor Magaña", tick, columns);
      const horizon = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña")) - 5;
      return frame.slice(horizon - 5, horizon + 1).map((row) => row.slice(columns / 2 - 8, columns / 2 + 8));
    };
    const disc = (row: { char: string }[]) => row.filter(({ char }) => /[▀▄]/.test(char)).length;
    const rows = sunRows(60);
    rows.forEach((row) => expect([...row].reverse()).toEqual(row));
    // It starts as a broad curve, not a spike, and widens on the way down.
    expect(disc(rows[0])).toBeGreaterThanOrEqual(5);
    expect(disc(rows[1])).toBeGreaterThan(disc(rows[0]));
    // Yellow at the top cools to magenta at the horizon.
    expect(rows[0].some(({ fg }) => fg === 229)).toBe(true);
    expect([60, 66, 72, 78].some((tick) => sunRows(tick)[5].some(({ fg }) => fg === 163))).toBe(true);
    // The crown stays whole while the slits below it move.
    expect(sunRows(66).slice(0, 2).map(disc)).toEqual(rows.slice(0, 2).map(disc));
    expect(sunRows(66).slice(2)).not.toEqual(rows.slice(2));
  }
});

test("Thunder Storm lightning bolts are yellow during a flash", () => {
  for (const columns of [40, 72, 120]) {
    const yellowBolt = (tick: number) => renderAnsiFrame(12, "Héctor Magaña", tick, columns)
      .slice(2, -2).flatMap((row) => row.slice(2, -2))
      .filter(({ char, fg }) => /[╱╲]/.test(char) && fg === 226);
    expect(yellowBolt(0).length).toBeGreaterThan(0);
    expect(yellowBolt(5)).toHaveLength(0);
  }
});

test("Mayan Ruins keeps gray stone, gold pyramid tips, green ground, and a matching frame", () => {
  const stone = [240, 244, 248, 252];
  const grass = [28, 34, 40];
  for (const columns of [40, 72, 120]) {
    for (const tick of [0, 60]) {
      const frame = renderAnsiFrame(14, "Héctor Magaña", tick, columns);
      const nameRow = frame.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
      const scene = frame.slice(2, nameRow - 1).flatMap((row) => row.slice(2, -2));
      expect(scene.some(({ char, fg }) => char === "▟" && stone.includes(fg))).toBe(true);
      expect(scene.some(({ char, fg }) => char === "◆" && fg === 220)).toBe(true);
      expect(frame[nameRow - 2].some(({ char, fg }) => /[▒▄]/.test(char) && grass.includes(fg))).toBe(true);
      const border = [...frame[0], ...frame[frame.length - 1], ...frame.slice(1, -1).flatMap((row) => [row[0], row[columns - 1]])];
      expect(border.every(({ fg }) => [...stone, ...grass, 220].includes(fg))).toBe(true);
      expect(frame[frame.length - 1].some(({ fg }) => grass.includes(fg))).toBe(true);
    }
  }
});

test("Pendulum bobs swing on an arc beneath fixed pivots", () => {
  for (const columns of [40, 72, 120]) {
    const count = columns < 56 ? 2 : 3;
    const pivotX = Math.round(0.5 * columns / count);
    const firstPendulumRight = pivotX + columns / (count * 2.5) + 1;
    const ticks = [0, 12, 24, 36, 48, 60, 72, 84, 96];
    const frames = ticks.map((tick) => renderAnsiFrame(13, "Héctor Magaña", tick, columns));
    const pivots = frames.map((frame) => frame[0].map(({ char }, x) => char === "┬" ? x : -1).filter((x) => x >= 0));
    pivots.forEach((positions) => expect(positions).toEqual(pivots[0]));

    const bobs = frames.map((frame, index) => {
      for (let y = 1; y < frame.length - 1; y += 1) {
        for (let x = 1; x < firstPendulumRight; x += 1) {
          if (frame[y].slice(x, x + 3).every(({ char, fg }) => char === "◉" && fg === 159)) return { x: x + 1, y };
        }
      }
      throw new Error(`First pendulum bob is missing at width ${columns}, tick ${ticks[index]}`);
    });
    const radii = bobs.map(({ x, y }) => Math.hypot(x - pivotX, y - 2));
    expect(Math.max(...radii) - Math.min(...radii)).toBeLessThan(1.5);
    expect(bobs[0].y).toBeGreaterThan(bobs[2].y);
    expect(bobs[4].y).toBeGreaterThan(bobs[6].y);
    expect(bobs[2].x).toBeGreaterThan(pivotX);
    expect(bobs[6].x).toBeLessThan(pivotX);
  }
});

test("candles start unlit and reveal the name as they ignite", () => {
  for (const columns of [40, 72, 120]) {
    const dark = renderAnsiFrame(15, "Héctor Magaña", 0, columns);
    const lighting = renderAnsiFrame(15, "Héctor Magaña", 8, columns);
    const lit = renderAnsiFrame(15, "Héctor Magaña", 20, columns);
    const nameCells = (frame: ReturnType<typeof renderAnsiFrame>) => {
      const row = frame.find((cells) => cells.map(({ char }) => char).join("").includes("Héctor Magaña"));
      return row!.filter(({ char }) => "Héctor Magaña".includes(char) && char !== " ");
    };
    const nameRow = dark.findIndex((row) => row.map(({ char }) => char).join("").includes("Héctor Magaña"));
    const letterCells = dark.slice(1, nameRow - 8).flat().filter(({ char }) => char === "█" || char === "▓");

    expect(frameText(dark)).not.toMatch(/[♦♠]/);
    expect(letterCells.length).toBeGreaterThan(0);
    expect(letterCells.every(({ fg }) => fg === 0)).toBe(true);
    expect(nameCells(dark).every(({ fg }) => fg === 0)).toBe(true);
    expect(nameCells(lighting).some(({ fg }) => fg > 0 && fg !== 231)).toBe(true);
    expect(nameCells(lit).every(({ fg }) => fg === 231)).toBe(true);
    expect(frameText(lit)).toMatch(/[♦♠]/);
  }
});

test("transitions reassemble the large mosaic letters within 0.6 seconds", () => {
  const early = renderAnsiFrame(1, "Héctor Magaña", 0, 96);
  const settled = renderAnsiFrame(1, "Héctor Magaña", 12, 96);
  const final = renderAnsiFrame(1, "Héctor Magaña", 168, 96);
  const letterCells = (frame: ReturnType<typeof renderAnsiFrame>) => frame.flat().filter((cell) => cell.char === "█").length;
  expect(letterCells(early)).toBeLessThan(letterCells(settled));
  expect(letterCells(final)).toBe(letterCells(settled));
});

test("every style breaks most of its lettering apart on the way in and on the way out", () => {
  // Candles in the dark instead lights its lettering up from black, which has its own test.
  const styles = STYLE_NAMES.map((_, style) => style).filter((style) => STYLE_NAMES[style] !== "Candles in the dark");
  for (const columns of [40, 72, 120]) {
    for (const style of styles) {
      const settled = renderAnsiFrame(style, "Héctor Magaña", 12, columns);
      const intact = (tick: number) => {
        const frame = renderAnsiFrame(style, "Héctor Magaña", tick, columns);
        let solid = 0;
        let kept = 0;
        settled.forEach((row, y) => row.forEach((cell, x) => {
          if (cell.char !== "█") return;
          solid += 1;
          if (frame[y][x].char === "█" || frame[y][x].char === "▓") kept += 1;
        }));
        return kept / solid;
      };
      expect(intact(1)).toBeLessThan(0.5);
      expect(intact(STYLE_TICKS - 2)).toBeLessThan(0.5);
    }
  }
});

test("dissolve mosaic background drifts without flashing a new pattern", () => {
  const background = (tick: number) => renderAnsiFrame(1, "Héctor Magaña", tick, 96)
    .slice(2, 7).flatMap((row) => row.slice(2, -2));
  for (let tick = 1; tick <= 20; tick += 1) {
    const previous = background(tick - 1);
    const current = background(tick);
    const changed = current.filter((cell, index) =>
      cell.char !== previous[index].char || cell.fg !== previous[index].fg || cell.bg !== previous[index].bg
    ).length;
    expect(changed).toBeGreaterThan(0);
    expect(changed).toBeLessThan(100);
  }
});

test("the full 40-character name fits at every grid width", () => {
  const longName = "ABCDEFGHIJKLMNOPQRSTUVWXYZABCDEFGHIJKLMN";
  for (const columns of [40, 72, 120]) {
    for (let style = 0; style < STYLE_NAMES.length; style += 1) {
      const frame = renderAnsiFrame(style, longName, 60, columns, true);
      frame.forEach((row) => expect(row).toHaveLength(columns));
      const exactText = frameText(frame).replace(/[^A-Z]/g, "");
      expect(exactText).toContain(longName);
    }
  }
  expect(renderAnsiFrame(3, "Héctor Magaña", 30, 96).flat().some((cell) => cell.bg !== 0)).toBe(true);
});

test("terminal serialization reproduces every browser grid with 256-color controls", () => {
  for (let style = 0; style < STYLE_NAMES.length; style += 1) {
    const frame = renderAnsiFrame(style, "Héctor Magaña", 20, 96);
    const ansi = serializeAnsiFrame(frame);
    expect(ansi.startsWith("\x1b[2J\x1b[H")).toBe(true);
    expect(ansi).toMatch(/\x1b\[38;5;\d+;48;5;\d+m/);
    expect(ansi.endsWith("\x1b[0m")).toBe(true);
    expect(ansi.replace(/\x1b\[[0-9;]*[A-Za-z]/g, "").replace(/\r\n/g, "\n")).toBe(frameText(frame));
  }
  expect(frameText(renderAnsiFrame(0, "Ada\x1b[31m", 0, 30))).not.toContain("\x1b");
});

test("previews a visitor name, validates empty input, and resets to the default", () => {
  render(<AsciiBanner />);
  const banner = screen.getByRole("region", { name: "Animated ANSI name banner" });
  mockBannerBounds(banner);

  fireEvent.click(screen.getByTestId("ansi-frame"), { clientY: 150 });
  const input = screen.getByRole("textbox", { name: "Type your name" });
  expect(input).toHaveFocus();
  expect(input).toHaveAttribute("maxLength", "40");
  fireEvent.change(input, { target: { value: "  Ada   Lovelace  " } });
  fireEvent.click(screen.getByRole("button", { name: "Preview" }));
  expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
  expect(banner).toHaveFocus();

  fireEvent.click(banner, { clientY: 150 });
  fireEvent.change(screen.getByRole("textbox", { name: "Type your name" }), { target: { value: "   " } });
  fireEvent.click(screen.getByRole("button", { name: "Preview" }));
  expect(screen.getByRole("alert")).toHaveTextContent("Please enter a name.");
  expect(screen.getByRole("heading", { name: "Ada Lovelace" })).toBeInTheDocument();
  fireEvent.click(screen.getByRole("button", { name: "Reset" }));
  expect(screen.getByRole("heading", { name: "Héctor Magaña" })).toBeInTheDocument();
});

test("name prompt shows only its title and wears the active scene's color and border", () => {
  const originalBounds = HTMLElement.prototype.getBoundingClientRect;
  const bounds = jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (this: HTMLElement) {
    if (this.classList.contains("ascii-banner__dialog")) return { width: 320, height: 320 } as DOMRect;
    return originalBounds.call(this);
  });
  try {
    render(<BbsPageFrame><AsciiBanner /></BbsPageFrame>);
    toggleControls();
    fireEvent.click(screen.getByRole("button", { name: "Matrix" }));
    fireEvent.keyDown(screen.getByRole("region", { name: "Animated ANSI name banner" }), { key: "Enter" });

    const dialog = screen.getByRole("dialog", { name: "Type your name" });
    expect(dialog.querySelectorAll("h2")).toHaveLength(1);
    expect(dialog.querySelectorAll("label, p")).toHaveLength(0);
    expect(dialog.closest<HTMLElement>(".bbs-page-frame")!.style.getPropertyValue("--bbs-ink")).toBe(styleInk(6));

    const top = dialog.querySelector(".bbs-page-frame__top")!;
    const columns = top.querySelectorAll("span").length;
    const rows = dialog.querySelector(".bbs-page-frame__left")!.querySelectorAll("span").length;
    const expectBorderAt = (tick: number) => expect(Array.from(top.querySelectorAll("span"), (cell) => cell.style.color))
      .toEqual(Array.from({ length: columns }, (_, x) => {
        const sample = document.createElement("span");
        sample.style.color = ansiColor(renderAnsiBorderCell(6, x, 0, columns, rows, tick).fg);
        return sample.style.color;
      }));
    expectBorderAt(0);
    act(() => { jest.advanceTimersByTime(TICK_MS * 3); });
    expectBorderAt(3);

    fireEvent.keyDown(dialog, { key: "Escape" });
    fireEvent.click(screen.getByRole("button", { name: "Pause animations" }));
    fireEvent.keyDown(screen.getByRole("region", { name: "Animated ANSI name banner" }), { key: "Enter" });
    const pausedTop = () => screen.getByRole("dialog").querySelector(".bbs-page-frame__top")!.innerHTML;
    const whenPaused = pausedTop();
    act(() => { jest.advanceTimersByTime(TICK_MS * 3); });
    expect(pausedTop()).toBe(whenPaused);
  } finally {
    bounds.mockRestore();
  }
});

test("traps dialog focus, closes on Escape, and discards an unsubmitted change", () => {
  render(<AsciiBanner />);
  const banner = screen.getByRole("region", { name: "Animated ANSI name banner" });
  mockBannerBounds(banner);
  toggleControls();
  fireEvent.click(banner, { clientY: 150 });
  const input = screen.getByRole("textbox", { name: "Type your name" });
  const firstButton = screen.getByRole("button", { name: "Close name dialog" });
  expect(screen.queryByRole("button", { name: "Close" })).not.toBeInTheDocument();
  firstButton.focus();
  fireEvent.keyDown(firstButton, { key: "Tab", shiftKey: true });
  expect(screen.getByRole("button", { name: "Reset" })).toHaveFocus();
  fireEvent.change(input, { target: { value: "Someone Else" } });
  fireEvent.keyDown(input, { key: "Escape" });
  expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  expect(screen.getByRole("heading", { name: "Héctor Magaña" })).toBeInTheDocument();
  expect(banner).toHaveFocus();
  expect(screen.getByRole("group", { name: "Animation style" })).toBeInTheDocument();
});

test("reduced motion keeps names static and disables automatic rotation", () => {
  mockMotionPreference(true);
  render(<AsciiBanner />);
  expect(screen.getByTestId("ansi-frame")).toHaveTextContent("Héctor Magaña");
  toggleControls();
  expect(screen.getByRole("button", { name: "Animation paused for reduced motion" })).toBeDisabled();
  act(() => jest.advanceTimersByTime(12000));
  expect(screen.getByRole("button", { name: "Chromatic frame" })).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByRole("button", { name: "The Cosmos" }));
  expect(screen.getByTestId("ansi-frame")).toHaveTextContent("Héctor Magaña");
});

test("a paused style resumes where it stopped and still plays its full nine seconds", () => {
  expect(STYLE_TICKS * TICK_MS).toBe(9000);
  render(<AsciiBanner />);
  toggleControls();
  const pressed = (style: string) => screen.getByRole("button", { name: style }).getAttribute("aria-pressed");

  act(() => jest.advanceTimersByTime(4000));
  fireEvent.click(screen.getByRole("button", { name: "Pause animations" }));
  act(() => jest.advanceTimersByTime(20000));
  fireEvent.click(screen.getByRole("button", { name: "Play animations" }));

  act(() => jest.advanceTimersByTime(4950));
  expect(pressed("Chromatic frame")).toBe("true");
  act(() => jest.advanceTimersByTime(50));
  expect(pressed("Dissolve mosaic")).toBe("true");
});

test("only the rows that changed are repainted between ticks", () => {
  render(<AsciiBanner />);
  const frame = screen.getByTestId("ansi-frame");
  const link = screen.getByRole("link", { name: "GitHub" });
  const nameRun = Array.from(frame.querySelectorAll("span")).find((span) => span.textContent === "Héctor Magaña")!;
  const before = frame.textContent;
  const repainted: Node[] = [];
  const observer = new MutationObserver((records) => records.forEach((record) => repainted.push(record.target)));
  observer.observe(frame, { subtree: true, childList: true, characterData: true, attributes: true });

  act(() => jest.advanceTimersByTime(TICK_MS * 3));
  const records = observer.takeRecords();
  observer.disconnect();
  records.forEach((record) => repainted.push(record.target));

  expect(frame.textContent).not.toBe(before);
  expect(repainted.length).toBeGreaterThan(0);
  expect(repainted.some((node) => link.contains(node) || nameRun.contains(node))).toBe(false);
});

test("symbols missing from Windows Courier New cannot push the rest of their row out of line", () => {
  // Each of these measured wider or narrower than one cell in its Windows fallback font.
  const offGrid = /[┊╱╲╵▟▦◆◇◉◯✦✳]/;
  const seen = new Set<string>();
  STYLE_NAMES.forEach((_, style) => {
    for (const tick of [6, 60, 120]) {
      const frame = renderAnsiFrame(style, "Héctor Magaña", tick, 72);
      const { container, unmount } = render(<pre><AnsiFrameRows frame={frame} /></pre>);
      expect(container.textContent).toBe(frameText(frame));
      const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const text = walker.currentNode.textContent!;
        if (!offGrid.test(text)) continue;
        expect(text).toHaveLength(1);
        expect(walker.currentNode.parentElement).toHaveClass("ascii-banner__cell");
        seen.add(text);
      }
      unmount();
    }
  });
  expect(seen.size).toBe(12);
});

test("letters below the baseline are not covered by a neighbouring row's background", () => {
  const { container } = render(<pre><AnsiFrameRows frame={renderAnsiFrame(0, "Peggy", 60, 72)} /></pre>);
  const runs = Array.from(container.querySelectorAll<HTMLElement>("pre > *"));
  for (const text of ["Peggy", PROFILE_TITLE, ...PROFILE_LINKS.map(({ label }) => label)]) {
    const run = runs.find(({ textContent }) => textContent === text)!;
    expect(run).toHaveClass("ascii-banner__text");
    expect(run.style.backgroundColor).toBe("");
  }
  expect(runs.filter(({ className }) => className === "ascii-banner__text")).toHaveLength(5);
});

test("repeated renders of one layout are identical and independent", () => {
  const first = renderAnsiFrame(4, "Ada Lovelace", 25, 72);
  const other = renderAnsiFrame(4, "Ada Lovelace", 26, 72);
  const again = renderAnsiFrame(4, "Ada Lovelace", 25, 72);
  expect(again).toEqual(first);
  expect(again).not.toBe(first);
  expect(frameText(other)).not.toBe(frameText(first));
  expect(renderAnsiFrame(4, "Grace Hopper", 25, 72)).not.toEqual(first);
});

test("the banner's own border matches the standalone border renderer", () => {
  for (let style = 0; style < STYLE_NAMES.length; style += 1) {
    const frame = renderAnsiFrame(style, "Héctor Magaña", 37, 72);
    const height = frame.length;
    for (const [x, y] of [[0, 0], [5, 0], [71, 0], [71, 9], [30, height - 1], [0, height - 1], [0, 12]]) {
      expect(frame[y][x]).toEqual(renderAnsiBorderCell(style, x, y, 72, height, 37));
    }
  }
});

test("every style's ink is a color its own border shows and is readable on black", () => {
  const [width, height] = [129, 42];
  const luminance = (hex: string) => {
    const [r, g, b] = [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16) / 255)
      .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const problems: string[] = [];
  STYLE_NAMES.forEach((name, style) => {
    const ink = styleInk(style);
    let matching = 0;
    let total = 0;
    for (let tick = 0; tick < STYLE_TICKS; tick += 15) {
      for (let y = 0; y < height; y += 1) {
        for (let x = 0; x < width; x += y === 0 || y === height - 1 ? 1 : width - 1) {
          total += 1;
          if (ansiColor(renderAnsiBorderCell(style, x, y, width, height, tick).fg) === ink) matching += 1;
        }
      }
    }
    if (matching / total < 0.02) problems.push(`${name}: ${ink} is ${(100 * matching / total).toFixed(1)}% of its border`);
    if ((luminance(ink) + 0.05) / 0.05 < 4.5) problems.push(`${name}: ${ink} is too dark`);
  });
  expect(problems).toEqual([]);
});

test("maps xterm color indexes to hex colors", () => {
  expect([0, 9, 15, 16, 196, 231, 232, 255].map(ansiColor))
    .toEqual(["#000000", "#ff0000", "#ffffff", "#000000", "#ff0000", "#ffffff", "#080808", "#eeeeee"]);
});
