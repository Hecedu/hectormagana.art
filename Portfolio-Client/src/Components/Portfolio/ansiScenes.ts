/**
 * The animation styles. Each scene owns its palette and three painters: the border,
 * the backdrop behind the name, and the block lettering. A scene's position in
 * SCENES is its style index.
 *
 * Scenery covers the stage: columns 2 to width - 3 and rows 2 to footerTop - 2.
 */
import { clamp, cycle, hash, mod } from "./ansiCells";
import { Scene, Stage } from "./ansiStage";

const WHITE = 231;

/** Narrow frames get two candles, wider ones four; this picks the candle lighting a position. */
function candleAt(position: number, span: number, width: number) {
  const candles = width < 56 ? 2 : 4;
  return Math.min(candles - 1, Math.floor(position / span * candles));
}

// Each candle catches in turn; its part of the lettering brightens with it.
function candleLight(tick: number, candle: number) {
  return clamp((tick - candle * 2) / 12, 0, 1);
}

const CANDLE_SHADES = [0, 52, 88, 124, 160, 166, 202, 208, 214, 220, 226, 230, 231];

function candleColor(light: number) {
  return CANDLE_SHADES[Math.round(clamp(light, 0, 1) * (CANDLE_SHADES.length - 1))];
}

const LEAF_GLYPHS = ["◆", "╱", "◇", "╲"];

/**
 * Staggers a transition across the lettering: a piece's own share of `fragment`, from 0
 * (in place) to 1 (fully broken away). Pieces with a higher `order` (0 to 1) settle first
 * in an intro and break away last in an outro; `spread` is how far apart they are staggered.
 */
function stagger(fragment: number, order: number, spread = 1) {
  return clamp(fragment * (1 + spread) - spread * order, 0, 1);
}

/** How far down the lettering a row sits: 0 on its top row, 1 on its bottom row. */
function depth(y: number, artTop: number, artHeight: number) {
  return clamp((y - artTop) / Math.max(1, artHeight - 1), 0, 1);
}

const chromaticFrame: Scene = {
  name: "Chromatic frame",
  palette: [196, 202, 220, 46, 51, 201],
  ink: 46,
  // Chromatic ribbons chase clockwise around the whole frame.
  border(cell, { edge, corner }, tick, palette) {
    const ribbon = mod(edge - tick * 2, 25);
    cell.fg = ribbon < 4 ? WHITE : cycle(palette, edge + Math.floor(tick / 2));
    if (!corner && ribbon < 4) cell.char = ribbon < 2 ? "▓" : "░";
  },
  backdrop(s) {
    const { width, footerTop, besideLetter } = s.layout;
    const { tick, palette } = s;
    for (let y = 2; y < footerTop - 1; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (besideLetter(x, y)) continue;
        const ribbon = mod(x + y * 2 - tick * 2, 25);
        if (ribbon < 4) s.paint(x, y, ribbon < 2 ? "▓" : "░", cycle(palette, x + tick));
      }
    }
  },
  letter(s, x, y) {
    const { tick, palette, fragment } = s;
    const ribbon = mod(x + y * 2 - tick * 2, 25);
    const color = ribbon < 4 ? WHITE : cycle(palette, x + Math.floor(tick / 2));
    if (fragment > 0) {
      // The lettering splits into red and cyan ghosts that converge on a green core.
      const { isLetter } = s.layout;
      const apart = fragment > 0.5;
      const split = Math.max(1, Math.round(fragment * 8));
      const ghost = apart ? "▓" : "▒";
      if (apart || !isLetter(x - split, y)) s.paint(x - split, y, ghost, 196);
      if (apart || !isLetter(x + split, y)) s.paint(x + split, y, ghost, 51);
      if (!apart) s.paint(x, y, fragment > 0.25 ? "▒" : "▓", fragment > 0.25 ? 46 : color);
      return;
    }
    s.paint(x, y, ribbon < 4 ? "▓" : "█", color);
  },
};

const dissolveMosaic: Scene = {
  name: "Dissolve mosaic",
  palette: [201, 165, 93, 39, 51, 231],
  ink: 201,
  // Mosaic fragments dissolve and reassemble in small clusters.
  border(cell, { edge, corner }, tick, palette) {
    const cluster = hash(Math.floor(edge / 3), Math.floor(tick / 3), 1) % 9;
    cell.fg = cycle(palette, Math.floor(edge / 3) + Math.floor(tick / 3));
    if (!corner && cluster < 5) cell.char = cluster < 2 ? "▓" : cluster < 4 ? "▒" : "░";
    if (cluster === 0) cell.bg = 53;
  },
  backdrop(s) {
    const { width, footerTop, besideLetter } = s.layout;
    const { tick, palette } = s;
    for (let y = 2; y < footerTop - 1; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const seed = hash(x, y, 1);
        const cluster = seed % 17;
        if (cluster >= 4) continue;
        // Keep fragments tied to their original cells. Staggered, slow steps
        // make them drift without replacing the whole pattern every few ticks.
        const driftX = Math.floor(tick * (0.08 + ((seed >>> 5) % 4) * 0.03) + ((seed >>> 9) % 16) / 16);
        const driftY = Math.floor(tick * (0.03 + ((seed >>> 13) % 3) * 0.02) + ((seed >>> 17) % 16) / 16);
        const outputX = 2 + mod(x - 2 + driftX, width - 4);
        const outputY = 2 + mod(y - 2 + driftY, footerTop - 3);
        if (besideLetter(outputX, outputY)) continue;
        s.paint(outputX, outputY, cluster === 0 ? "▓" : cluster < 3 ? "▒" : "░", palette[seed % palette.length], cluster === 0 ? 53 : 0);
      }
    }
  },
  letter(s, x, y) {
    const { tick, palette, fragment } = s;
    const cluster = hash(Math.floor(x / 3), Math.floor(y / 2), 3);
    const outputX = x + Math.round((cluster % 9 - 4) * fragment);
    const outputY = y + Math.round(((cluster >>> 4) % 7 - 3) * fragment);
    const color = cycle(palette, Math.floor(x / 3) + Math.floor(y / 2) + Math.floor(tick / 3));
    s.paint(outputX, outputY, fragment > 0.5 ? "▓" : "█", color);
  },
};

const clockSweep: Scene = {
  name: "Clock sweep",
  palette: [220, 208, 201, 93, 51, 231],
  ink: 201,
  // A radial clock hand sweeps the same direction as the scene.
  border(cell, { x, y, width, height, corner }, tick) {
    const angle = mod(Math.atan2(x - (width - 1) / 2, (height - 1) / 2 - y), Math.PI * 2);
    const trail = mod(tick * 0.15 - angle, Math.PI * 2);
    cell.fg = trail < 0.2 ? WHITE : trail < 0.75 ? 226 : trail < 1.8 ? 201 : 93;
    if (!corner && trail < 0.2) cell.char = "▓";
  },
  backdrop(s) {
    const { width, footerTop, besideLetter } = s.layout;
    for (let y = 2; y < footerTop - 1; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (besideLetter(x, y)) continue;
        const radius = s.radius(x, y);
        const trail = s.trail(s.angle(x, y));
        if (trail < 0.19 && radius < 1.1) s.paint(x, y, "▓", 226);
        else if (radius > 0.82 && radius < 1.08) {
          s.paint(x, y, trail < 0.65 ? "▓" : trail < 1.8 ? "▒" : "░", trail < 0.65 ? 226 : trail < 1.8 ? 201 : 93);
        } else if (mod(radius * 18 - s.tick * 0.35, 9) < 0.8 && radius < 1.12) {
          s.paint(x, y, "·", 51);
        }
      }
    }
  },
  letter(s, x, y) {
    const { fragment } = s;
    const angle = s.angle(x, y);
    const trail = s.trail(angle);
    let outputX = x + Math.round(Math.sin(angle) * fragment * 4);
    const outputY = y - Math.round(Math.cos(angle) * fragment * 2);
    if (trail < 0.32) outputX += Math.sign(x - s.layout.centerX);
    const color = trail < 0.45 ? WHITE : trail < 1.5 ? 51 : trail < 2.4 ? 201 : 220;
    s.paint(outputX, outputY, trail < 0.32 ? "▓" : "█", color);
  },
};

const PRISM_LETTER_COLORS = [45, 51, 201, 231];

const prismaticWave: Scene = {
  name: "Prismatic wave",
  palette: [21, 27, 33, 45, 51, 201],
  ink: 51,
  // The prismatic wave bends through both axes.
  border(cell, { x, y, width, corner }, tick, palette) {
    const wave = Math.sin(Math.abs(x - width / 2) * 0.5 + y * 0.75 - tick * 0.8);
    cell.fg = wave > 0.7 ? WHITE : cycle(palette, Math.floor((wave + 1) * 3) + Math.floor(tick / 5));
    if (!corner && wave > 0.7) cell.char = "▒";
    cell.bg = wave > 0.85 ? 18 : 0;
  },
  backdrop(s) {
    const { width, footerTop, centerX, besideLetter } = s.layout;
    const { tick, palette } = s;
    for (let y = 2; y < footerTop - 1; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (besideLetter(x, y)) continue;
        const distance = Math.abs(x - centerX);
        const band = mod(distance * 0.5 + y * 0.75 - tick * 0.8, 18);
        if (band < 5) s.paint(x, y, band < 2 ? "▓" : "▒", cycle(palette, Math.floor(distance / 4) + tick), band < 2 ? 18 : 17);
      }
    }
  },
  letter(s, x, y) {
    const { artTop, fontWidth, fontHeight, centerX } = s.layout;
    const { tick, fragment } = s;
    const relativeY = y - artTop;
    const wave = Math.sin(relativeY * 0.8 - tick * 0.16);
    const lineWave = Math.sin(Math.floor(relativeY / (fontHeight + 1)) * 1.2 - tick * 0.16);
    if (fragment > 0) {
      // A tall standing wave bends the lettering through both axes and flattens out.
      const waveX = x + Math.round(Math.sin(relativeY * 0.9 - tick * 0.6) * fragment * 9);
      const waveY = y + Math.round(Math.cos(x * 0.35 - tick * 0.6) * fragment * 2);
      const glyph = fragment > 0.6 ? "░" : fragment > 0.3 ? "▒" : "▓";
      s.paint(waveX, waveY, glyph, cycle(s.palette, relativeY + Math.floor(x / 6) + tick), fragment > 0.6 ? 17 : 0);
      return;
    }
    // Tall letters ripple row by row; the small lettering sways a whole line at a time.
    const outputX = x + (fontWidth === 5
      ? Math.round(wave * 0.6 + fragment * 2 * Math.sign(wave))
      : Math.round(lineWave + fragment * Math.sign(lineWave)));
    const band = mod(Math.abs(x - centerX) * 0.5 + y * 0.75 - tick * 0.8, 18);
    const color = band < 4 ? WHITE : cycle(PRISM_LETTER_COLORS, Math.floor(x / 5) + Math.floor(tick / 3));
    s.paint(outputX, y, band < 4 ? "▓" : "█", color);
  },
};

const risingFlames: Scene = {
  name: "Rising flames",
  palette: [88, 124, 160, 196, 202, 208, 214, 220, 226],
  ink: 208,
  // Heat rises along the sides, with embers at the top.
  border(cell, { x, y, height, top, bottom, corner }, tick) {
    const rise = height - 1 - y;
    const flame = Math.sin(x * 0.31 + tick * 0.15) ** 8 * 7 + Math.sin(x * 0.72 - tick * 0.19) ** 10 * 4;
    const ember = mod(x + tick, 13) < 2;
    cell.fg = top ? ember ? 226 : 208 : rise < flame + 2 ? rise < 3 ? 226 : 202 : 124;
    if (!corner && ((top && ember) || (!top && rise < flame + 2))) cell.char = top ? "*" : rise < 3 ? "▓" : "░";
    cell.bg = bottom ? 52 : 0;
  },
  backdrop(s) {
    const { width, footerTop, artTop, artHeight, isLetter, besideLetter } = s.layout;
    const { tick, palette } = s;
    // How high the fire reaches in each column this tick.
    const tongues = new Float64Array(width);
    for (let x = 2; x < width - 2; x += 1) {
      const edgeBoost = width < 60 && (x < 8 || x > width - 9) ? 3 : 0;
      tongues[x] = 1.5 + edgeBoost
        + 6 * Math.sin(x * 0.31 + tick * 0.15) ** 8
        + 4 * Math.sin(x * 0.72 - tick * 0.19) ** 10
        + hash(Math.floor(x / 2), 0, Math.floor(tick / 3)) % 3;
    }
    const flickerSeed = Math.floor(tick / 2);
    for (let y = 2; y < footerTop - 1; y += 1) {
      const rise = footerTop - 2 - y;
      for (let x = 2; x < width - 2; x += 1) {
        // Flames lick right up to the bottom of the lettering but stay clear of the rest.
        if (rise >= tongues[x] || isLetter(x, y) || (y < artTop + artHeight - 2 && besideLetter(x, y))) continue;
        if (hash(x, y, flickerSeed) % 11 > (rise < 2 ? 2 : 1)) {
          const heat = rise < 2 ? 7 : rise < 4 ? 6 : rise < 7 ? 5 : 4;
          s.paint(x, y, rise < 2 ? "▓" : rise < tongues[x] - 2 ? "▒" : "░", palette[heat], rise < 2 ? 52 : 0);
        }
      }
    }
    const emberCount = Math.floor(width / 7);
    for (let ember = 0; ember < emberCount; ember += 1) {
      const x = 2 + hash(ember, 0, 11) % (width - 4);
      const travel = mod(Math.floor(tick * 0.7) + hash(ember, 1, 12), Math.max(8, footerTop - 3));
      const y = footerTop - 2 - travel;
      if (y > 1 && !besideLetter(x, y)) s.paint(x, y, travel % 3 === 0 ? "*" : "·", 214);
    }
  },
  letter(s, x, y) {
    const { artTop, artHeight } = s.layout;
    const { tick, fragment } = s;
    const relativeY = y - artTop;
    const lowerHalf = relativeY > artHeight / 2;
    const gust = Math.max(0, Math.sin(tick * 0.12));
    if (fragment > 0) {
      const spark = hash(x, y, 4);
      if (!s.leaving) {
        // Each tongue of fire lifts its column of the lettering out of the flames below.
        const rise = stagger(fragment, hash(Math.floor(x / 2), 0, 4) % 8 / 7);
        if (rise > 0) {
          const outputY = y + Math.round(rise * Math.min(10, s.layout.footerTop - 2 - y));
          s.paint(x, outputY, rise > 0.6 ? "░" : rise > 0.3 ? "▒" : "▓", rise > 0.6 ? 160 : rise > 0.3 ? 202 : 220, 52);
          return;
        }
      } else {
        // The lettering burns from the bottom up and drifts away as embers.
        const burn = stagger(fragment, 1 - depth(y, artTop, artHeight));
        if (burn > 0.7 && spark % 3 === 0) return;
        if (burn > 0) {
          const outputX = x + Math.round(Math.sin(y + tick * 0.5) * burn * 2);
          const outputY = y - Math.round(burn * (3 + (spark >>> 4) % 6));
          if (burn > 0.7) s.paint(outputX, outputY, spark % 2 ? "*" : "·", 214);
          else s.paint(outputX, outputY, burn > 0.35 ? "░" : "▒", burn > 0.35 ? 202 : 226, burn > 0.35 ? 0 : 52);
          return;
        }
      }
    }
    const outputX = lowerHalf ? x + Math.round(gust * Math.sin(relativeY * 0.7)) : x;
    const outputY = y;
    const heat = mod(relativeY + Math.floor(tick / 2), 5);
    s.paint(outputX, outputY, gust > 0.8 && lowerHalf ? "▓" : "█", heat < 2 ? WHITE : heat < 4 ? 226 : 220, 52);
  },
};

const GEM_LETTER_COLORS = [51, 159, 201, 165, 45];

const gemGlow: Scene = {
  name: "Gem Glow",
  palette: [27, 33, 39, 45, 51, 129, 165, 201, 231],
  ink: 45,
  // Faceted gems pulse and catch moving glints.
  border(cell, { edge, corner }, tick, palette) {
    const facet = mod(edge, 11);
    const glint = mod(tick + edge * 2, 17) < 3;
    cell.fg = glint ? WHITE : cycle(palette, Math.floor(edge / 11));
    if (!corner && (facet === 0 || facet === 1 || glint)) cell.char = facet === 0 ? "◆" : "◇";
  },
  backdrop(s) {
    const { width, footerTop, stageTop, stageBottom, besideLetter } = s.layout;
    const { tick, palette } = s;
    const stageRows = stageBottom - stageTop + 1;
    const sparkles = Math.max(stageRows, Math.floor(width / 2));
    for (let sparkle = 0; sparkle < sparkles; sparkle += 1) {
      const x = 2 + hash(sparkle, 0, 5) % (width - 4);
      const y = stageTop + mod(sparkle * 7 + Math.floor(tick * 0.08), stageRows);
      if (!besideLetter(x, y)) s.paint(x, y, sparkle % 7 === 0 ? "◇" : "·", palette[sparkle % palette.length]);
    }
    const gems = Math.max(3, Math.floor(width / 17));
    for (let gem = 0; gem < gems; gem += 1) {
      const cx = Math.round((gem + 0.5) * width / gems);
      const cy = gem % 2 === 0 ? stageTop + 4 : stageBottom - 2;
      const radius = 3 + Math.round((1 + Math.sin(tick * 0.16 + gem * 1.7)) * 0.9);
      for (let dy = -radius; dy <= radius; dy += 1) {
        for (let dx = -radius; dx <= radius; dx += 1) {
          const x = cx + dx;
          const y = cy + dy;
          const facet = Math.abs(dx) + Math.abs(dy) * 1.5;
          if (x < 2 || x >= width - 2 || y < 2 || y >= footerTop - 1 || facet > radius || besideLetter(x, y)) continue;
          const glint = mod(tick + gem * 7 + dx * 2 - dy, 15) < 3;
          s.paint(x, y, facet < 1 ? "◆" : glint ? "◇" : facet > radius - 1 ? "·" : "░", glint ? WHITE : cycle(palette, gem + Math.floor(facet)));
        }
      }
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const facet = mod(Math.floor((x - y * 2 + tick * 0.65) / 3), 7);
    const shard = hash(Math.floor(x / 3), Math.floor(y / 2), 5);
    // Shards fly along the facets' diagonals, glinting as they lock into place.
    const flight = stagger(fragment, (shard >>> 8) % 8 / 7, 0.8);
    if (flight > 0) {
      const reach = 3 + (shard >>> 4) % 5;
      const outputX = x + Math.round((shard % 2 ? 2 : -2) * reach * flight);
      const outputY = y + Math.round(((shard >>> 1) % 2 ? 0.6 : -0.6) * reach * flight);
      if (flight > 0.4) s.paint(outputX, outputY, (x + y) % 2 ? "◆" : "◇", cycle(s.palette, shard >>> 12));
      else s.paint(outputX, outputY, "▓", WHITE);
      return;
    }
    s.paint(x, y, facet === 0 ? "▓" : "█", facet < 2 ? WHITE : GEM_LETTER_COLORS[facet - 2]);
  },
};

const MATRIX_TRAIL_GLYPHS = ["0", "1", "┊", "¦"];

const matrix: Scene = {
  name: "Matrix",
  palette: [22, 28, 34, 40, 46, 82, 118, 231],
  ink: 46,
  // Matrix code streams downward on the vertical rails.
  border(cell, { x, y, width, edge, horizontal, corner }, tick) {
    const column = x === 0 ? 0 : x === width - 1 ? 1 : Math.floor(x / 2);
    const scan = mod(y - Math.floor(tick * (0.55 + column % 3 * 0.12)), 10);
    cell.fg = scan === 0 ? 82 : scan < 3 ? 118 : scan < 7 ? 46 : 28;
    if (!corner && (!horizontal || mod(x - tick, 9) < 3)) {
      cell.char = scan === 0 ? "█" : hash(edge, Math.floor(tick / 3), 6) % 2 ? "1" : "0";
    }
  },
  backdrop(s) {
    const { width, footerTop, besideLetter } = s.layout;
    const { tick } = s;
    for (let x = 2; x < width - 2; x += 2) {
      const speed = 1 + (hash(x, 0, 6) % 3) * 0.45;
      const head = mod(Math.floor(tick * speed * 0.55) + hash(x, 1, 6), footerTop + 8) - 4;
      for (let trail = 0; trail < 9; trail += 1) {
        const y = head - trail;
        if (y < 2 || y >= footerTop - 1 || besideLetter(x, y)) continue;
        const glyph = trail === 0 ? "█" : MATRIX_TRAIL_GLYPHS[hash(x, y, Math.floor(tick / 3)) % 4];
        s.paint(x, y, glyph, trail === 0 ? WHITE : trail < 3 ? 118 : trail < 6 ? 46 : 28);
      }
    }
  },
  letter(s, x, y) {
    const scan = mod(y - s.tick * 0.55, 8);
    const outputY = y - Math.round((3 + hash(x, 0, 6) % 5) * s.fragment);
    s.paint(x, outputY, scan < 1.5 ? "▓" : "█", scan < 1.5 ? WHITE : scan < 3 ? 118 : (x + y) % 3 === 0 ? 82 : 46);
  },
};

/** Mountain peaks as fractions of the frame width, with their heights in rows. */
const SNOW_PEAKS = [
  { at: 0.18, height: 3 },
  { at: 0.51, height: 5 },
  { at: 0.83, height: 4 },
];

const snowFall: Scene = {
  name: "Snow Fall",
  palette: [24, 31, 38, 45, 117, 153, 159, 231],
  ink: 153,
  // Snow falls down the sides and collects on the bottom rail.
  border(cell, { x, y, bottom, corner }, tick) {
    const flake = mod(y - Math.floor(tick * 0.32) + hash(x, 0, 7), 9);
    cell.fg = bottom ? 153 : flake === 0 ? WHITE : flake < 3 ? 159 : 153;
    if (!corner && bottom) cell.char = mod(x, 7) < 3 ? "▄" : "░";
    else if (!corner && flake === 0) cell.char = "✳";
  },
  backdrop(s) {
    const { width, footerTop, besideLetter } = s.layout;
    const { tick } = s;
    const flakes = Math.floor(width * 1.8);
    for (let flake = 0; flake < flakes; flake += 1) {
      const speed = 0.18 + (hash(flake, 0, 7) % 4) * 0.08;
      const y = 2 + mod(Math.floor(tick * speed) + hash(flake, 1, 7), Math.max(5, footerTop - 3));
      const drift = Math.sin(tick * 0.09 + flake * 1.9) * 2;
      const x = 2 + mod(Math.round(hash(flake, 2, 7) + drift + tick * speed * 0.3), width - 4);
      if (y < footerTop - 1 && !besideLetter(x, y)) {
        s.paint(x, y, flake % 5 === 0 ? "✳" : flake % 3 === 0 ? "*" : "·", flake % 5 === 0 ? WHITE : flake % 3 === 0 ? 159 : 153);
      }
    }
    // The mountain range is fixed and drawn over the lettering's margin.
    const mountainBase = footerTop - 2;
    const peaks = SNOW_PEAKS.map((peak) => ({ x: width * peak.at, height: peak.height }));
    const slopeWidth = Math.max(2, width / 22);
    for (let x = 2; x < width - 2; x += 1) {
      const peak = peaks.reduce((highest, candidate) =>
        candidate.height - Math.abs(x - candidate.x) / slopeWidth > highest.height - Math.abs(x - highest.x) / slopeWidth
          ? candidate : highest
      );
      const rise = Math.max(0, peak.height - Math.abs(x - peak.x) / slopeWidth);
      const ridgeY = mountainBase - Math.floor(rise);
      for (let y = ridgeY; y <= mountainBase; y += 1) {
        if (y === ridgeY && rise >= 1) {
          s.paint(x, y, Math.abs(x - peak.x) < 1 ? "▲" : x < peak.x ? "╱" : "╲", WHITE);
        } else {
          s.paint(x, y, "▓", y - ridgeY < 2 ? 117 : 38);
        }
      }
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const frost = mod(x - y + tick * 0.45, 12);
    if (fragment > 0) {
      const { artTop, artHeight } = s.layout;
      const flake = hash(x, y, 7);
      if (!s.leaving) {
        // Flakes drift down and pile up into the lettering, bottom rows first.
        const fall = stagger(fragment, depth(y, artTop, artHeight) * 0.8 + flake % 5 / 20);
        if (fall > 0) {
          const outputX = x + Math.round(Math.sin(tick * 0.4 + x) * fall * 1.5);
          const outputY = y - Math.round(fall * (5 + hash(x, 0, 7) % 5));
          if (fall > 0.4) s.paint(outputX, outputY, flake % 3 === 0 ? "✳" : flake % 3 === 1 ? "*" : "·", flake % 3 === 0 ? WHITE : 159);
          else s.paint(outputX, outputY, "▓", WHITE);
          return;
        }
      } else {
        // The lettering thaws: columns slump and drip away.
        const melt = stagger(fragment, hash(x, 1, 7) % 8 / 7);
        if (melt > 0.85 && flake % 2) return;
        if (melt > 0) {
          const outputY = y + Math.round(melt * melt * (3 + hash(x, 2, 7) % 4));
          s.paint(x, outputY, melt > 0.6 ? "·" : melt > 0.3 ? "░" : "▒", melt > 0.6 ? 38 : melt > 0.3 ? 117 : 153);
          return;
        }
      }
    }
    s.paint(x, y, frost < 2 ? "▓" : "█", frost < 2 ? WHITE : frost < 5 ? 159 : 153);
  },
};

const AUTUMN_LETTER_COLORS = [220, 214, 208, 202, 231];

const autumnLeaves: Scene = {
  name: "Autumn Leaves",
  palette: [88, 124, 160, 166, 172, 202, 208, 214, 220],
  ink: 208,
  // Leaves tumble down the sides into an autumn floor.
  border(cell, { x, y, edge, bottom, corner }, tick, palette) {
    const fall = mod(y - Math.floor(tick * 0.25) + hash(x, 0, 8), 12);
    cell.fg = cycle(palette, Math.floor(edge / 4) + Math.floor(tick / 4));
    if (!corner && bottom) cell.char = mod(x + Math.floor(tick / 6), 5) === 0 ? "◆" : "▄";
    else if (!corner && fall < 2) cell.char = cycle(LEAF_GLYPHS, Math.floor(tick / 4) + edge);
  },
  backdrop(s) {
    const { width, footerTop, besideLetter } = s.layout;
    const { tick, palette } = s;
    const leaves = Math.floor(width * 0.9);
    for (let leaf = 0; leaf < leaves; leaf += 1) {
      const speed = 0.16 + (hash(leaf, 0, 8) % 4) * 0.07;
      const fall = tick * speed + hash(leaf, 1, 8);
      const y = 2 + mod(Math.floor(fall), Math.max(5, footerTop - 3));
      const swirl = Math.sin(tick * 0.12 + leaf * 1.7) * 3;
      const x = 2 + mod(Math.round(hash(leaf, 2, 8) + swirl + fall * 0.4), width - 4);
      if (y < footerTop - 1 && !besideLetter(x, y)) {
        const turn = mod(Math.floor(tick / 4) + leaf, 4);
        s.paint(x, y, LEAF_GLYPHS[turn], palette[4 + hash(leaf, 3, 8) % 5]);
        // Wider frames give face-on leaves a stem.
        if (width >= 56 && turn % 2 === 0 && !besideLetter(x + 1, y)) s.paint(x + 1, y, turn === 0 ? "╲" : "╱", palette[2]);
      }
    }
    for (let x = 2; x < width - 2; x += 1) {
      if (hash(x, 0, Math.floor(tick / 6)) % 4 !== 0) s.paint(x, footerTop - 2, "▄", palette[hash(x, 1, 8) % palette.length]);
    }
  },
  letter(s, x, y) {
    const { artTop, fontHeight } = s.layout;
    const { tick, fragment } = s;
    const wind = Math.sin(tick * 0.13 + Math.floor((y - artTop) / (fontHeight + 1)) * 1.2);
    const leaf = hash(Math.floor(x / 3), Math.floor(y / 2), 8);
    // A gust carries the lettering in as tumbling leaves, and later blows it off downwind.
    const blown = stagger(fragment, (leaf >>> 6) % 8 / 7);
    if (blown > 0) {
      const side = s.leaving ? 1 : -1;
      const outputX = x + side * Math.round(blown * (8 + leaf % 9));
      const outputY = y + side * Math.round(blown * (2 + (leaf >>> 3) % 3)) + Math.round(Math.sin(blown * 6 + leaf) * blown * 1.5);
      if (blown > 0.3) s.paint(outputX, outputY, cycle(LEAF_GLYPHS, leaf + Math.floor(tick / 2)), s.palette[4 + leaf % 5]);
      else s.paint(outputX, outputY, "▓", s.palette[4 + leaf % 5]);
      return;
    }
    const outputX = x + Math.round(wind * 0.7);
    const color = cycle(AUTUMN_LETTER_COLORS, Math.floor(x / 4) + Math.floor(tick / 3));
    s.paint(outputX, y, mod(x + y * 2 - tick, 13) < 3 ? "▓" : "█", color);
  },
};

const COSMOS_LETTER_COLORS = [201, 159, 51, 231];

const theCosmos: Scene = {
  name: "The Cosmos",
  palette: [17, 18, 54, 93, 129, 165, 201, 51, 231],
  ink: 201,
  // Stars orbit the perimeter and flare as they pass.
  border(cell, { edge, perimeter, corner }, tick) {
    const orbit = mod(edge - tick * 1.4, perimeter);
    const star = mod(orbit, 23);
    cell.fg = star < 2 ? WHITE : star < 6 ? 201 : 54;
    if (!corner && star < 6) cell.char = star < 2 ? "✦" : star < 4 ? "+" : "·";
  },
  backdrop(s) {
    const { width, footerTop, centerX, stageCenterY, stageRadiusY, besideLetter } = s.layout;
    const { tick } = s;
    for (let y = 2; y < footerTop - 1; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (besideLetter(x, y)) continue;
        const radius = s.radius(x, y);
        if (radius < 1.15 && mod(radius * 18 - tick * 0.45, 9) < 1.4) s.paint(x, y, "░", radius < 0.75 ? 54 : 93);
      }
    }
    // Stars fly outward from the center and brighten as they near the edge.
    const stars = Math.floor(width * 1.2);
    for (let star = 0; star < stars; star += 1) {
      const angle = (hash(star, 0, 9) % 628) / 100;
      const speed = 0.005 + (hash(star, 1, 9) % 5) * 0.002;
      const depth = mod(hash(star, 2, 9) / 1000 + tick * speed, 1.1);
      const x = Math.round(centerX + Math.sin(angle) * depth * width * 0.45);
      const y = Math.round(stageCenterY - Math.cos(angle) * depth * Math.max(7, stageRadiusY * 0.95));
      if (x < 2 || x >= width - 2 || y < 2 || y >= footerTop - 1 || besideLetter(x, y)) continue;
      s.paint(x, y, depth > 0.7 ? (star % 4 === 0 ? "✦" : "*") : depth > 0.35 ? "+" : "·", depth > 0.7 ? WHITE : depth > 0.35 ? 201 : 93);
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const angle = s.angle(x, y);
    const orbit = mod(angle * 5 - tick * 0.11, 7);
    const outputX = x + Math.round(Math.sin(angle) * fragment * 4);
    const outputY = y - Math.round(Math.cos(angle) * fragment * 3);
    const color = orbit < 1.5 ? WHITE : cycle(COSMOS_LETTER_COLORS, Math.floor(x / 6) + Math.floor(tick / 3));
    s.paint(outputX, outputY, orbit < 1.5 ? "▓" : "█", color);
  },
};

const INVADER_FRAMES = [
  [" ▄█▄ ", "█████", "█ █ █"],
  [" ▄█▄ ", "█████", " █ █ "],
];
const PLAYER_SHIP = ["  ▲  ", "▄███▄"];
const INVADER_LETTER_COLORS = [46, 51, 201, 226];

const spaceInvaders: Scene = {
  name: "Space Invaders",
  palette: [21, 51, 46, 201, 226, 231],
  ink: 51,
  // Invader formation marches while lasers cross the rails.
  border(cell, { x, y, top, bottom, horizontal, corner }, tick) {
    const march = Math.round(Math.sin(tick * 0.1) * 2);
    const formation = mod(x + march, 12);
    const laser = mod(y - Math.floor(tick * 0.65), 11) < 2;
    const invader = top && formation < 4;
    const ship = bottom && mod(x - Math.round(Math.sin(tick * 0.07) * 5), 13) < 3;
    cell.fg = invader || ship || (laser && !horizontal) ? WHITE : formation < 4 ? 46 : 51;
    if (!corner && top && formation < 4) cell.char = formation === 1 ? "▲" : "▄";
    else if (!corner && !horizontal && laser) cell.char = "│";
    else if (!corner && ship) cell.char = "▄";
  },
  // The fleet rocks from side to side while its lasers cross the player's return fire.
  backdrop(s) {
    const { width, footerTop, centerX } = s.layout;
    const { tick } = s;
    const march = Math.round(Math.sin(tick * 0.1) * 2);
    const fleet = width < 56 ? 2 : Math.floor(width / 16);
    const enemies = Array.from({ length: fleet }, (_, alien) => ({
      alien,
      x: Math.round((alien + 0.5) * width / fleet) - 2 + march,
      y: width < 56 || alien % 2 === 1 ? footerTop - 8 : 2,
    }));
    enemies.forEach(({ x, alien }) => {
      const shotY = 2 + mod(Math.floor(tick * 0.65) + alien * 7, Math.max(4, footerTop - 3));
      s.paintBehind(x + 2, shotY, shotY % 2 ? "│" : "╵", alien % 2 ? 196 : 226);
    });
    const shipX = Math.round(centerX + Math.sin(tick * 0.07) * width * 0.27);
    for (let trail = 0; trail < 5; trail += 1) {
      const y = footerTop - 6 - mod(Math.floor(tick * 0.9), Math.max(5, footerTop - 5)) - trail;
      s.paintBehind(shipX, y, trail === 0 ? "↑" : "│", trail === 0 ? WHITE : 51);
    }
    enemies.forEach(({ x, y, alien }) => s.sprite(x, y, cycle(INVADER_FRAMES, Math.floor(tick / 6) + alien), WHITE));
    s.sprite(shipX - 2, footerTop - 4, PLAYER_SHIP, WHITE);
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const scan = mod(y * 2 - tick, 13);
    if (fragment > 0) {
      if (!s.leaving) {
        // The lettering marches down like the fleet: a sidestep, then a drop.
        const step = Math.ceil(fragment * 5);
        s.paint(x + (step % 2 ? 2 : -2), y - step * 2, step > 1 ? "▓" : "█", step > 1 ? 46 : WHITE);
        return;
      }
      // A laser rakes across the lettering, blasting it apart from left to right.
      const blast = stagger(fragment, x / s.layout.width, 2);
      if (blast > 0) {
        const debris = hash(x, y, 10);
        const outputX = x + Math.round((debris % 5 - 2) * blast * 2);
        const outputY = y + Math.round(((debris >>> 3) % 3 - 1) * blast * 2);
        if (blast < 0.3) s.paint(x, y, "▓", WHITE);
        else if (blast < 0.65) s.paint(outputX, outputY, "▒", 226);
        else if (blast < 0.9 && debris % 2) s.paint(outputX, outputY, "·", 196);
        return;
      }
    }
    const color = scan < 3 ? WHITE : cycle(INVADER_LETTER_COLORS, Math.floor(x / 5) + Math.floor(tick / 5));
    s.paint(x, y, scan < 3 ? "▓" : "█", color);
  },
};

const MAZE_BLUE = 27;
const PELLET_YELLOW = 226;
/** Pacman's mouth, from wide open to closed. */
const PACMAN_FRAMES = [
  [" ▄██▄ ", "█████ ", "██    ", "█████ ", " ▀██▀ "],
  [" ▄██▄ ", "██████", "████  ", "██████", " ▀██▀ "],
  [" ▄██▄ ", "██████", "██████", "██████", " ▀██▀ "],
];
const GHOST = [" ▄██▄ ", "██████", "██████", "██████", "▀ ▀ ▀"];
/** Ticks for the pair to cross the frame once. */
const PACMAN_RUN_TICKS = 80;
/** Columns the chasing pair occupies, which is also how far offscreen a run starts. */
const PACMAN_PAIR_WIDTH = 14;

const pacman: Scene = {
  name: "Pacman",
  palette: [226, 220, 39, 201, 196, 231],
  ink: 226,
  narrowLetters: true,
  // A lit trail travels around the dotted frame.
  border(cell, { edge, perimeter, corner }, tick) {
    const chase = mod(edge - Math.floor(tick * 0.6), perimeter);
    cell.fg = chase < 4 ? 220 : 226;
    if (!corner && mod(edge, 5) === 0) cell.char = "·";
  },
  // A blue maze surrounds the name; yellow pellets stay outside its walls.
  backdrop(s) {
    const { width, footerTop, artTop, artHeight, artWidth } = s.layout;
    const { tick } = s;
    const mazeLeft = Math.max(1, Math.floor((width - artWidth) / 2) - 3);
    const mazeRight = width - 1 - mazeLeft;
    const mazeTop = Math.max(2, artTop - 3);
    const mazeBottom = artTop + artHeight + 3;
    for (let x = mazeLeft; x <= mazeRight; x += 1) {
      s.paint(x, mazeTop, x === mazeLeft ? "╔" : x === mazeRight ? "╗" : "═", MAZE_BLUE);
      s.paint(x, mazeBottom, x === mazeLeft ? "╚" : x === mazeRight ? "╝" : "═", MAZE_BLUE);
    }
    for (let y = mazeTop + 1; y < mazeBottom; y += 1) {
      s.paint(mazeLeft, y, "║", MAZE_BLUE);
      s.paint(mazeRight, y, "║", MAZE_BLUE);
    }
    const dividerStep = Math.max(5, Math.floor((mazeRight - mazeLeft) / 4));
    for (let x = mazeLeft + dividerStep; x < mazeRight; x += dividerStep) {
      s.paint(x, mazeTop + 1, "║", MAZE_BLUE);
      s.paint(x, mazeBottom - 1, "║", MAZE_BLUE);
    }
    if (mazeTop > 1) {
      for (let x = 4; x < width - 4; x += Math.max(8, Math.floor(width / 7))) {
        s.paint(x, mazeTop - 1, "●", PELLET_YELLOW);
      }
    }
    const sideXs = [Math.floor(mazeLeft / 2), Math.ceil((mazeRight + width - 1) / 2)];
    for (const x of sideXs) {
      if (x < 2 || x >= width - 2) continue;
      for (let y = mazeTop + 2; y < mazeBottom; y += 4) s.paint(x, y, "●", PELLET_YELLOW);
    }
    for (let x = 2; x < width - 2; x += 1) {
      s.paint(x, footerTop - 2, x % 13 === 0 ? "╦" : "═", MAZE_BLUE);
    }
    // The pair starts wholly outside the left edge and finishes wholly outside
    // the right edge before its next run begins in the reversed order.
    const run = Math.floor(tick / PACMAN_RUN_TICKS);
    const left = -PACMAN_PAIR_WIDTH
      + Math.round((tick % PACMAN_RUN_TICKS) * (width + PACMAN_PAIR_WIDTH) / (PACMAN_RUN_TICKS - 1));
    const ghostLeads = run % 2 === 0;
    const pacX = left + (ghostLeads ? 0 : 8);
    const ghostX = left + (ghostLeads ? 8 : 0);
    const laneY = footerTop - 7;
    s.sprite(pacX, laneY, cycle(PACMAN_FRAMES, Math.floor(tick / 3)), PELLET_YELLOW);
    s.paintBehind(pacX + 3, laneY + 1, "●", 0, PELLET_YELLOW);
    const ghostColor = ghostLeads ? 21 : 39;
    s.sprite(ghostX, laneY, GHOST, ghostColor);
    s.paintBehind(ghostX + 2, laneY + 2, "◉", WHITE, ghostColor);
    s.paintBehind(ghostX + 3, laneY + 2, "◉", WHITE, ghostColor);
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const chase = mod(x - tick * 0.6, 19);
    if (fragment > 0) {
      const across = x / s.layout.width;
      if (!s.leaving) {
        // The lettering starts as a field of pellets that power up from left to right.
        const pellet = stagger(fragment, 1 - across, 2);
        if (pellet > 0) {
          if (pellet <= 0.25) s.paint(x, y, "▓", WHITE);
          else if (pellet <= 0.6) s.paint(x, y, "░", 220);
          else if (x % 2 === 0 && (y - s.layout.artTop) % 2 === 0) s.paint(x, y, "·", PELLET_YELLOW);
          return;
        }
      } else {
        // The lettering is eaten from left to right, leaving a few crumbs at the bite.
        const eaten = stagger(fragment, across, 2);
        if (eaten > 0) {
          if (eaten <= 0.2) s.paint(x, y, "▒", WHITE);
          else if (eaten <= 0.5 && (x + y) % 2 === 0) s.paint(x, y, "·", PELLET_YELLOW);
          return;
        }
      }
    }
    s.paint(x, y, chase < 4 ? "▓" : "█", chase < 4 ? WHITE : chase < 10 ? 226 : 220);
  },
};

/** Lightning strikes for the first few ticks of every period. */
const thunderFlash = (tick: number) => mod(tick, 43) < 5;
const STORM_LETTER_COLORS = [33, 45, 159, 231];

const thunderStorm: Scene = {
  name: "Thunder Storm",
  palette: [17, 18, 24, 33, 45, 231],
  ink: 33,
  // Rain runs down the sides; the thunder flash lights everything.
  border(cell, { x, y, top, horizontal, corner }, tick) {
    const flash = thunderFlash(tick);
    const rain = mod(y - Math.floor(tick * 0.7) + hash(x, 0, 12), 7);
    cell.fg = flash ? WHITE : rain < 2 ? 159 : 33;
    if (!corner && !horizontal && rain < 2) cell.char = rain === 0 ? "╱" : "│";
    else if (!corner && top && mod(x + Math.floor(tick / 3), 17) < 2) cell.char = flash ? "╱" : "▓";
  },
  backdrop(s) {
    const { width, footerTop } = s.layout;
    const { tick } = s;
    const flash = thunderFlash(tick);
    for (let x = 2; x < width - 2; x += 1) {
      const cloud = 2 + Math.round(1.1 * Math.sin(x * 0.19 + tick * 0.025) + Math.sin(x * 0.41));
      for (let y = 2; y <= cloud + 1; y += 1) s.paintBehind(x, y, y === cloud + 1 ? "▄" : "▓", flash ? WHITE : y === 2 ? 24 : 33);
    }
    for (let drop = 0; drop < width * 1.4; drop += 1) {
      const x = 2 + mod(hash(drop, 0, 12) - Math.floor(tick * 0.4), width - 4);
      const y = 4 + mod(hash(drop, 1, 12) + Math.floor(tick * (0.55 + drop % 3 * 0.18)), Math.max(5, footerTop - 5));
      s.paintBehind(x, y, drop % 4 === 0 ? "╱" : "│", drop % 4 === 0 ? 159 : 45);
    }
    if (flash) {
      const boltX = Math.round(width * (0.25 + (hash(Math.floor(tick / 43), 0, 12) % 50) / 100));
      for (let step = 0; step < footerTop - 5; step += 1) {
        s.paintBehind(boltX + (step % 4 < 2 ? 0 : 1), 3 + step, step % 2 ? "╲" : "╱", 226);
      }
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const flash = thunderFlash(tick);
    if (fragment > 0) {
      if (!s.leaving) {
        // Lightning strobes the lettering into view along a jagged, bolt-shaped offset.
        if (hash(x, y, tick) % 10 < fragment * 7) return;
        const zigzag = (y - s.layout.artTop) % 4 < 2 ? 1 : -1;
        s.paint(x + zigzag * Math.round(fragment * 6), y, "▓", tick % 2 ? 159 : WHITE);
        return;
      }
      // The downpour washes the lettering away in streaks.
      const wash = stagger(fragment, hash(x, 0, 12) % 8 / 7);
      if (wash > 0.9 && hash(x, y, 12) % 2) return;
      if (wash > 0) {
        const outputY = y + Math.round(wash * (3 + hash(x, 1, 12) % 6));
        s.paint(x, outputY, wash > 0.5 ? "│" : wash > 0.25 ? "▒" : "▓", wash > 0.5 ? 45 : 159);
        return;
      }
    }
    const color = flash ? WHITE : cycle(STORM_LETTER_COLORS, Math.floor(x / 5) + Math.floor(tick / 4));
    s.paint(x, y, flash || mod(x + y - tick, 15) < 2 ? "▓" : "█", color);
  },
};

const pendulumCount = (width: number) => (width < 56 ? 2 : 3);
const pendulumPivotX = (index: number, width: number) => Math.round((index + 0.5) * width / pendulumCount(width));
const pendulumPhase = (index: number, tick: number) => tick * 0.065 + index * 1.8;
const PENDULUM_BOB = [" ◯ ", "◉◉◉", " ◯ "];
const PENDULUM_LETTER_COLORS = [45, 159, 231];

const pendulum: Scene = {
  name: "Pendulum",
  palette: [24, 31, 38, 45, 159, 231],
  ink: 31,
  // Fixed pivots and moving floor reflections frame the swinging bobs.
  border(cell, { x, y, width, top, bottom, horizontal, corner }, tick) {
    const count = pendulumCount(width);
    let pivotDistance = Infinity;
    let reflectionDistance = Infinity;
    for (let index = 0; index < count; index += 1) {
      const pivot = pendulumPivotX(index, width);
      const reflection = pivot + Math.sin(pendulumPhase(index, tick)) * width / (count * 2.5);
      pivotDistance = Math.min(pivotDistance, Math.abs(x - pivot));
      reflectionDistance = Math.min(reflectionDistance, Math.abs(x - reflection));
    }
    const distance = top ? pivotDistance : reflectionDistance;
    cell.fg = distance < 2 ? WHITE : distance < 6 ? 159 : 31;
    if (!corner && top && pivotDistance < 1) cell.char = "┬";
    else if (!corner && bottom && reflectionDistance < 1) cell.char = "·";
    else if (!corner && !horizontal && mod(y + Math.round(tick * 0.2), 8) === 0) cell.char = "·";
  },
  backdrop(s) {
    const { width, footerTop } = s.layout;
    const count = pendulumCount(width);
    const pivotY = 2;
    const length = Math.max(5, footerTop - 6);
    const reach = Math.min(width / (count * 2.5), length * 0.65);
    const maxAngle = Math.asin(reach / length);
    for (let index = 0; index < count; index += 1) {
      const pivotX = pendulumPivotX(index, width);
      const phase = pendulumPhase(index, s.tick);
      const angle = maxAngle * Math.sin(phase);
      const bobX = pivotX + Math.round(length * Math.sin(angle));
      const bobY = pivotY + Math.round(length * Math.cos(angle));
      s.paintBehind(pivotX, pivotY, "┬", 159);
      for (let y = pivotY + 1; y < bobY; y += 1) {
        const x = Math.round(pivotX + (bobX - pivotX) * (y - pivotY) / (bobY - pivotY));
        s.paintBehind(x, y, bobX < pivotX ? "╱" : bobX > pivotX ? "╲" : "│", 45);
      }
      // Fading echoes trail where the bob has just been.
      for (let echo = 1; echo <= 3; echo += 1) {
        const oldAngle = maxAngle * Math.sin(phase - echo * 0.13);
        const oldX = pivotX + Math.round(length * Math.sin(oldAngle));
        const oldY = pivotY + Math.round(length * Math.cos(oldAngle));
        s.paintBehind(oldX, oldY + 2, "·", 31);
      }
      s.sprite(bobX - 1, bobY - 1, PENDULUM_BOB, index % 2 ? WHITE : 159);
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const relativeY = y - s.layout.artTop;
    const swing = Math.sin(tick * 0.065 + relativeY * 0.18);
    // The lettering hangs from its top row and swings like a bob, wide at first and damping to rest.
    const arc = fragment * Math.cos(fragment * Math.PI * 3) * (3 + Math.min(relativeY, 9) * 1.1);
    const outputX = x + Math.round(swing * 0.7 + arc);
    const outputY = y - Math.round(Math.abs(arc) * 0.15);
    const glint = mod(x - tick * 0.5, 17) < 2;
    const color = glint ? WHITE : cycle(PENDULUM_LETTER_COLORS, Math.floor(x / 6) + Math.floor(tick / 7));
    if (fragment > 0.35) s.paint(outputX, outputY, fragment > 0.7 ? "▒" : "▓", 159);
    else s.paint(outputX, outputY, glint ? "▓" : "█", color);
  },
};

const GRASS_GREENS = [28, 34, 40];
const STONE_GRAYS = [240, 244, 248, 252];
const RUINS_LETTER_COLORS = [240, 248, 34, 252];
/** Gold sunlight sweeps diagonally across the ruins; true inside the lit band. */
const inSunbeam = (x: number, y: number, tick: number) => mod(x + y - tick * 0.4, 21) < 3;

const mayanRuins: Scene = {
  name: "Mayan Ruins",
  palette: [28, 34, 40, 240, 244, 248, 252, 220],
  ink: 220,
  // Stone rails meet a grassy base, with gold sunlight passing over them.
  border(cell, { x, y, height, edge, bottom, horizontal, corner }, tick) {
    const sunlit = inSunbeam(x, y, tick);
    const rail = bottom || (!horizontal && y > height * 0.7) ? GRASS_GREENS : STONE_GRAYS;
    cell.fg = sunlit ? 220 : cycle(rail, Math.floor(edge / 5));
    if (!corner && mod(edge, 6) === 0) cell.char = sunlit ? "◆" : "▦";
    else if (!corner && sunlit) cell.char = "▓";
  },
  backdrop(s) {
    const { width, footerTop, centerX } = s.layout;
    const { tick } = s;
    const narrow = width < 56;
    const ground = footerTop - 2;
    for (let x = 2; x < width - 2; x += 1) {
      s.paintBehind(x, ground, x % 3 === 0 ? "▒" : "▄", x % 5 === 0 ? 40 : x % 3 === 0 ? 28 : 34);
    }
    const temples = narrow ? [Math.round(centerX)] : [Math.round(width * 0.23), Math.round(width * 0.76)];
    const levels = narrow ? 3 : 5;
    temples.forEach((cx, index) => {
      for (let level = 0; level < levels; level += 1) {
        const y = ground - level;
        const half = levels + 3 - level * 2;
        for (let x = cx - half; x <= cx + half; x += 1) {
          const edge = x === cx - half || x === cx + half;
          s.paintBehind(x, y, edge ? "▟" : (x + level) % 3 ? "▓" : "▦", edge ? 252 : (x + level) % 3 === 0 ? 240 : level % 2 ? 248 : 244);
        }
      }
      s.paintBehind(cx, ground - levels, "◆", 220);
      const torchX = cx + (index % 2 ? -levels - 3 : levels + 3);
      s.paintBehind(torchX, ground - 2, "╥", 248);
      s.paintBehind(torchX, ground - 3, mod(tick + index * 7, 6) < 3 ? "♠" : "♦", 220);
    });
    for (let x = 3; x < width - 3; x += 7) {
      const glint = mod(tick + x, 23) < 4;
      s.paintBehind(x, 2 + hash(x, 0, 14) % 3, glint ? "✦" : "·", glint ? 220 : 248);
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const sunlit = inSunbeam(x, y, tick);
    if (fragment > 0) {
      const { artTop, artHeight } = s.layout;
      const block = hash(Math.floor(x / 4), Math.floor((y - artTop) / 2), 14);
      const course = depth(y, artTop, artHeight);
      if (!s.leaving) {
        // Stone blocks drop into place course by course, from the ground up.
        const drop = stagger(fragment, course * 0.75 + block % 4 / 12, 1.5);
        if (drop > 0) {
          s.paint(x, y - Math.round(drop * (5 + (block >>> 4) % 4)), drop > 0.5 ? "▦" : "▓", STONE_GRAYS[block % 4]);
          return;
        }
      } else {
        // The ruin crumbles from the top, its blocks tumbling to dust.
        const crumble = stagger(fragment, course * 0.6 + block % 5 / 12.5, 1.5);
        if (crumble > 0.9 && block % 2) return;
        if (crumble > 0) {
          const outputX = x + Math.round(((block >>> 4) % 3 - 1) * crumble * 2);
          const outputY = y + Math.round(crumble * crumble * (6 + (block >>> 8) % 5));
          s.paint(outputX, outputY, crumble > 0.6 ? "░" : crumble > 0.3 ? "▒" : "▓", crumble > 0.6 ? 240 : 244);
          return;
        }
      }
    }
    const color = sunlit ? 220 : cycle(RUINS_LETTER_COLORS, Math.floor(x / 6) + Math.floor(tick / 8));
    s.paint(x, y, sunlit ? "▓" : "█", color);
  },
};

const CANDLE_WAX = ["▐█▌"];

const candlesInTheDark: Scene = {
  name: "Candles in the dark",
  palette: [52, 88, 124, 166, 208, 226, 231],
  ink: 226,
  // The border brightens as the candles are lit.
  border(cell, { width, edge, perimeter, corner }, tick) {
    const light = candleLight(tick, candleAt(edge, perimeter, width));
    const glow = Math.sin(tick * 0.22 + Math.floor(edge / 12) * 2.7);
    cell.fg = light === 0 ? 236 : candleColor(light * (glow > 0.5 ? 1 : 0.8));
    if (light > 0 && !corner && mod(edge, 12) === 0) cell.char = glow > 0 ? "♦" : "♠";
    else if (light > 0.6 && !corner && glow > 0.7 && mod(edge, 4) === 0) cell.char = "·";
  },
  backdrop(s) {
    const { width, footerTop } = s.layout;
    const { tick } = s;
    const candles = width < 56 ? 2 : 4;
    const base = footerTop - 2;
    for (let candle = 0; candle < candles; candle += 1) {
      const cx = Math.round((candle + 0.5) * width / candles);
      const top = base - 3 - candle % 3;
      const flicker = Math.sin(tick * 0.22 + candle * 2.7);
      const light = candleLight(tick, candle);
      const lit = light > 0;
      if (lit) {
        // A diamond of dim light around the flame.
        for (let dy = -3; dy <= 3; dy += 1) {
          for (let dx = -6; dx <= 6; dx += 1) {
            if (Math.abs(dx) + Math.abs(dy) * 1.7 < 6) {
              s.paintBehind(cx + dx, top - 1 + dy, "·", candleColor(light * (Math.abs(dx) < 3 ? 0.45 : 0.25)));
            }
          }
        }
      }
      for (let y = top; y <= base; y += 1) s.sprite(cx - 1, y, CANDLE_WAX, lit ? y === top ? WHITE : 250 : 242);
      s.paintBehind(cx, top - 1, "│", lit ? 94 : 238);
      if (lit) {
        s.paintBehind(cx + Math.round(flicker), top - 2, "♦", candleColor(light * (flicker > 0 ? 1 : 0.85)));
        s.paintBehind(cx + Math.round(flicker * 2), top - 3, flicker > 0.3 ? "·" : "♠", candleColor(light * 0.8));
      }
      for (let x = cx - 3; x <= cx + 3; x += 1) s.paintBehind(x, base + 1, "▄", lit ? 94 : 238);
    }
  },
  letter(s, x, y) {
    const { width, artTop } = s.layout;
    const { tick, fragment } = s;
    const glow = Math.sin(tick * 0.17 + x * 0.25 + (y - artTop) * 0.55);
    const outputX = x + Math.round(glow * fragment);
    const light = candleLight(tick, candleAt(x, width, width));
    s.paint(outputX, y, glow > 0.7 ? "▓" : "█", candleColor(light * (glow > 0.7 ? 1 : glow > 0 ? 0.95 : 0.85)));
  },
  nameColor(s, x) {
    return candleColor(candleLight(s.tick, candleAt(x, s.layout.width, s.layout.width)));
  },
};

const GLOBE_LETTER_COLORS = [45, 51, 159];

const earthGlobe: Scene = {
  name: "Earth globe",
  palette: [17, 18, 24, 31, 38, 45, 46, 231],
  ink: 46,
  // Rotating land and sea bands circle the globe.
  border(cell, { y, edge, corner }, tick, palette) {
    const longitude = edge * 0.13 + tick * 0.045;
    const land = Math.sin(longitude + y * 0.45) > 0.35;
    const meridian = Math.abs(Math.sin(longitude * 5)) < 0.13;
    cell.fg = meridian ? WHITE : land ? 46 : cycle(palette, Math.floor(edge / 5) + Math.floor(tick / 5));
    if (!corner && meridian) cell.char = "◌";
    else if (!corner && land) cell.char = "▓";
  },
  backdrop(s) {
    const { width, footerTop, centerX } = s.layout;
    const narrow = width < 56;
    const rx = narrow ? 10 : Math.min(width * 0.35, 24);
    const ry = narrow ? 3.5 : Math.min((footerTop - 4) * 0.52, 9);
    const globeY = narrow ? footerTop - 5 : Math.round((footerTop - 1) / 2);
    const rotation = s.tick * 0.035;
    for (let y = 2; y < footerTop - 1; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const nx = (x - centerX) / rx;
        const ny = (y - globeY) / ry;
        const distance = nx * nx + ny * ny;
        if (distance > 1.05) {
          if (hash(x, y, 16) % 53 === 0) s.paintBehind(x, y, "·", 31);
          continue;
        }
        const rim = distance > 0.88;
        const longitude = Math.asin(clamp(nx, -1, 1)) + rotation;
        const latitude = Math.asin(clamp(ny, -1, 1));
        const gridLine = Math.abs(Math.sin(longitude * 5)) < 0.13 || Math.abs(Math.sin(latitude * 6)) < 0.11;
        const land = Math.sin(longitude * 3.4 + Math.sin(latitude * 4)) + Math.cos(latitude * 8 - longitude * 2.2) > 0.65;
        s.paintBehind(x, y, rim ? "◌" : land ? "▓" : gridLine ? "·" : "░", rim ? 159 : land ? 46 : gridLine ? 45 : 24);
      }
    }
  },
  letter(s, x, y) {
    const { tick, fragment } = s;
    const longitude = x * 0.13 + tick * 0.045;
    const land = Math.sin(longitude + (y - s.layout.artTop) * 0.45) > 0.35;
    if (fragment > 0) {
      // The lettering rides the globe's surface: it turns into view around one limb
      // and later turns out of sight around the other.
      const { centerX, artWidth } = s.layout;
      const half = artWidth / 2 + 1;
      const turned = Math.asin(clamp((x - centerX) / half, -1, 1)) + fragment * Math.PI * 0.85 * (s.leaving ? -1 : 1);
      const facing = Math.cos(turned);
      if (facing <= 0) return;
      const shade = facing < 0.35 ? "░" : facing < 0.7 ? "▒" : "▓";
      s.paint(Math.round(centerX + half * Math.sin(turned)), y, shade, facing < 0.35 ? 24 : facing < 0.7 ? 38 : land ? 46 : 45);
      return;
    }
    const outputX = x;
    const glint = mod(x - tick * 0.4, 17) < 2;
    const color = glint ? WHITE : land ? 46 : cycle(GLOBE_LETTER_COLORS, Math.floor(x / 5) + Math.floor(tick / 5));
    s.paint(outputX, y, glint ? "▓" : "█", color);
  },
};

/** Paints scenery only inside the stage's columns and rows, for subjects that scroll or sway. */
function scenery(s: Stage, x: number, y: number, char: string, fg: number, bg = 0) {
  if (x >= 2 && x < s.layout.width - 2 && y >= 2) s.paintBehind(x, y, char, fg, bg);
}

/** Like Stage.sprite, but clipped to the stage. */
function scenerySprite(s: Stage, x: number, y: number, rows: readonly string[], fg: number) {
  for (let dy = 0; dy < rows.length; dy += 1) {
    for (let dx = 0; dx < rows[dy].length; dx += 1) {
      if (rows[dy][dx] !== " ") scenery(s, x + dx, y + dy, rows[dy][dx], fg);
    }
  }
}

const SANDSTONE = [130, 166, 172, 208, 215];
/** Column of the sun as it crosses the desert sky. */
const desertSunX = (tick: number, width: number) => 4 + mod(tick * width / 220 + width * 0.2, width - 8);

/** Block glyphs by which quarters are filled: 1 top left, 2 top right, 4 bottom left, 8 bottom right. */
const QUARTERS = " ▘▝▀▖▌▞▛▗▚▐▜▄▙▟█";
/** Bands of Entrada sandstone, one per half row up from the ground. */
const ENTRADA = [130, 166, 166, 172, 166, 166, 166, 172, 166];

/** Straight-line interpolation through `table`, whose rows start with their position and are sorted by it. */
function along(table: readonly (readonly number[])[], at: number, column: number) {
  let next = 1;
  while (next < table.length - 1 && table[next][0] < at) next += 1;
  const from = table[next - 1];
  const to = table[next];
  return from[column] + (to[column] - from[column]) * clamp((at - from[0]) / (to[0] - from[0]), 0, 1);
}

/**
 * Delicate Arch as seen from the rim of its bowl. Each row is a height from the top (0) to the ground (1), then the
 * outer left, inner left, inner right, and outer right edges in units of the arch's height. The inner edges meet
 * above the opening. Its landmarks are the flat cap with a ledge on its right, the slender left leg pinched to a
 * waist above a bulge, and the massive right leg that flares toward the ground. The ledge and the waist are drawn a
 * little deeper than life so they survive at this size.
 */
const DELICATE_ARCH = [
  [0, 0.37, 0.6, 0.6, 0.84],
  [0.03, 0.32, 0.6, 0.6, 0.88],
  [0.13, 0.31, 0.6, 0.6, 0.88],
  [0.15, 0.29, 0.6, 0.6, 0.8],
  [0.2, 0.25, 0.6, 0.6, 0.84],
  [0.27, 0.21, 0.55, 0.55, 0.92],
  [0.31, 0.19, 0.46, 0.6, 0.94],
  [0.36, 0.17, 0.43, 0.67, 1.01],
  [0.45, 0.17, 0.4, 0.75, 1.08],
  [0.51, 0.18, 0.34, 0.77, 1.12],
  [0.55, 0.21, 0.31, 0.77, 1.15],
  [0.59, 0.21, 0.31, 0.78, 1.17],
  [0.62, 0.14, 0.36, 0.78, 1.18],
  [0.71, 0.13, 0.41, 0.77, 1.24],
  [0.81, 0.14, 0.42, 0.76, 1.27],
  [0.9, 0.15, 0.42, 0.74, 1.28],
  [0.94, 0.04, 0.4, 0.74, 1.3],
  [1, 0, 0.4, 0.74, 1.32],
] as const;
const DELICATE_ARCH_WIDTH = 1.32;

/**
 * Landscape Arch, the park's longest: a thin ribbon between two abutments. Each row is a position from its left end
 * (0) to its right end (1), then the height of the ribbon's upper and lower surfaces above the ground.
 */
const LANDSCAPE_ARCH = [
  [0, 0.1, 0], [0.08, 0.45, 0], [0.11, 0.55, 0], [0.15, 0.66, 0.35], [0.24, 0.87, 0.67], [0.36, 1, 0.8],
  [0.5, 1, 0.8], [0.63, 0.94, 0.72], [0.71, 0.87, 0.48], [0.76, 0.8, 0.15], [0.78, 0.78, 0], [0.9, 0.58, 0], [1, 0.25, 0],
] as const;

/** Fills a rock outline at four pixels per cell, lit from above and on the edges that face the sun, with the far edges and undersides in shadow. */
function sandstone(s: Stage, left: number, right: number, top: number, ground: number, sunX: number, inside: (x: number, y: number) => boolean) {
  for (let y = top; y < ground; y += 1) {
    for (let x = left; x <= right; x += 1) {
      const quarters = (inside(x + 0.25, y + 0.25) ? 1 : 0) + (inside(x + 0.75, y + 0.25) ? 2 : 0)
        + (inside(x + 0.25, y + 0.75) ? 4 : 0) + (inside(x + 0.75, y + 0.75) ? 8 : 0);
      if (!quarters) continue;
      const toSun = sunX < x ? -1 : 1;
      const facing = !inside(x + 0.5 + toSun, y + 0.5);
      const crest = !inside(x + 0.5, y - 0.25);
      const shaded = !inside(x + 0.5 - toSun, y + 0.5) || (y < ground - 1 && !inside(x + 0.5, y + 1.25));
      const band = (ground - 1 - y) * 2;
      const lower = shaded ? 94 : cycle(ENTRADA, band);
      const edge = facing ? 222 : crest ? 215 : lower;
      if (quarters < 15) scenery(s, x, y, QUARTERS[quarters], edge);
      else if (facing) scenery(s, x, y, "▓", 222, 215);
      else scenery(s, x, y, "▀", crest ? 215 : shaded ? 94 : cycle(ENTRADA, band + 1), lower);
    }
  }
}

const utahArches: Scene = {
  name: "Utah Arches",
  palette: [52, 88, 130, 166, 172, 208, 215, 222, 226],
  ink: 208,
  // Layered sandstone, with windblown grains and the sun passing along the top rail.
  border(cell, { x, y, width, edge, top, corner }, tick) {
    const sunlit = top && Math.abs(x - desertSunX(tick, width)) < 4;
    const grain = mod(edge - tick, 14) < 2;
    cell.fg = sunlit ? 226 : grain ? 222 : cycle(SANDSTONE, Math.floor(y / 3) + Math.floor(edge / 9));
    if (!corner && sunlit) cell.char = "▓";
    else if (!corner && grain) cell.char = "░";
  },
  backdrop(s) {
    const { width, artWidth, footerTop } = s.layout;
    const { tick } = s;
    const ground = footerTop - 2;
    const sunX = Math.round(desertSunX(tick, width));
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -2; dx <= 2; dx += 1) {
        if (Math.abs(dx) + Math.abs(dy) * 2 < 4) scenery(s, sunX + dx, 3 + dy, "█", dy < 0 ? 226 : 220);
      }
    }
    // Sand blows across the desert floor behind the rock.
    const grains = Math.floor(width / 3);
    for (let grain = 0; grain < grains; grain += 1) {
      const x = 2 + mod(hash(grain, 0, 17) + Math.floor(tick * (0.5 + grain % 3 * 0.25)), width - 4);
      scenery(s, x, ground - 1 - hash(grain, 1, 17) % 4, grain % 4 === 0 ? "░" : "·", 215);
    }
    for (let x = 2; x < width - 2; x += 1) scenery(s, x, ground, x % 4 === 0 ? "▒" : "▄", x % 4 === 0 ? 130 : 166);
    const narrow = width < 56;
    // Delicate Arch stands taller where there is open sky beside the name.
    const rise = (width - artWidth) / 2 >= 20 ? 10 : 8;
    // A cell is 0.6em wide and 1.05em tall.
    const scale = rise * 1.05 / 0.6;
    const archWidth = Math.ceil(DELICATE_ARCH_WIDTH * scale);
    const archX = narrow ? Math.round((width - archWidth) / 2) : 3;
    sandstone(s, archX, archX + archWidth, ground - rise, ground, sunX, (x, y) => {
      const height = (y - ground + rise) / rise;
      if (height < 0) return false;
      const reach = (x - archX) / scale;
      return reach >= along(DELICATE_ARCH, height, 1) && reach <= along(DELICATE_ARCH, height, 4)
        && (reach <= along(DELICATE_ARCH, height, 2) || reach >= along(DELICATE_ARCH, height, 3));
    });
    if (!narrow) {
      // A flat-topped butte stands between the arches.
      const butte = Math.round(width * 0.53);
      for (let y = ground - 3; y < ground; y += 1) {
        for (let x = butte - 3 - (y - ground + 3); x <= butte + 3 + (y - ground + 3); x += 1) {
          scenery(s, x, y, "▓", cycle(SANDSTONE, ground - y));
        }
      }
    }
    if (!narrow) {
      const start = Math.round(width * 0.64);
      const span = width - 4 - start;
      const height = width < 90 ? 4 : 5;
      sandstone(s, start, start + span, ground - height, ground, sunX, (x, y) => {
        const position = (x - start) / span;
        const above = (ground - y) / height;
        return position >= 0 && position <= 1 && above <= along(LANDSCAPE_ARCH, position, 1) && above >= along(LANDSCAPE_ARCH, position, 2);
      });
    }
  },
  letter(s, x, y) {
    const { artTop, artHeight, width } = s.layout;
    const { tick, fragment } = s;
    const relativeY = y - artTop;
    if (fragment > 0) {
      if (!s.leaving) {
        // Strata slide in from alternating sides and stack up, the lowest layer first.
        const slide = stagger(fragment, depth(y, artTop, artHeight));
        if (slide > 0) {
          const outputX = x + (relativeY % 2 ? 1 : -1) * Math.round(slide * (10 + relativeY % 3 * 2));
          s.paint(outputX, y, slide > 0.5 ? "░" : "▒", cycle(SANDSTONE, relativeY));
          return;
        }
      } else {
        // Wind erodes the rock from the top, carrying it off as sand.
        const sand = hash(Math.floor(x / 2), y, 17);
        const erosion = stagger(fragment, depth(y, artTop, artHeight) * 0.5 + sand % 8 / 14);
        if (erosion > 0.8 && sand % 3 === 0) return;
        if (erosion > 0) {
          const outputX = x + Math.round(erosion * (6 + (sand >>> 4) % 8));
          const outputY = y - Math.round(Math.sin(erosion * 3 + sand) * erosion * 1.5);
          s.paint(outputX, outputY, erosion > 0.6 ? "·" : erosion > 0.3 ? "░" : "▒", erosion > 0.6 ? 222 : 215);
          return;
        }
      }
    }
    const sunlit = Math.abs(x - desertSunX(tick, width)) < 3;
    s.paint(x, y, sunlit ? "▓" : "█", sunlit ? 229 : cycle(SANDSTONE, relativeY));
  },
};

/** True where the fog bank is thick enough to hide what is behind it. */
const inFog = (x: number, y: number, tick: number, threshold: number) =>
  Math.sin(x * 0.12 + tick * 0.05 + y * 0.9) + Math.sin(x * 0.05 - tick * 0.03 + y) > threshold;

const goldenGate: Scene = {
  name: "Golden Gate",
  palette: [124, 160, 166, 202, 208, 24, 31, 38, 245, 250, 255],
  ink: 202,
  // Orange steel with fog drifting past and traffic crossing the bottom rail.
  border(cell, { edge, bottom, corner }, tick) {
    const fog = Math.sin(edge * 0.15 - tick * 0.08) > 0.6;
    const traffic = bottom && mod(edge - tick, 13) < 1;
    cell.fg = traffic ? WHITE : fog ? 250 : cycle([160, 166, 202], Math.floor(edge / 6));
    if (!corner && traffic) cell.char = "▀";
    else if (!corner && fog) cell.char = "░";
  },
  backdrop(s) {
    const { width, footerTop } = s.layout;
    const { tick } = s;
    const ground = footerTop - 2;
    const deckY = ground - 1;
    const towerHeight = 7;
    const towerTop = deckY - towerHeight;
    const leftTower = Math.round(width * 0.27);
    const rightTower = width - 1 - leftTower;
    const mid = (leftTower + rightTower) / 2;
    // The main cable sags between the towers and runs straight down to each anchorage.
    const cableY = (x: number) => {
      if (x < leftTower) return towerTop + Math.round((leftTower - x) / (leftTower - 2) * (towerHeight - 1));
      if (x > rightTower) return towerTop + Math.round((x - rightTower) / (width - 3 - rightTower) * (towerHeight - 1));
      return deckY - 1 - Math.round((towerHeight - 1) * ((x - mid) / (mid - leftTower)) ** 2);
    };
    for (let x = 2; x < width - 2; x += 1) {
      const y = cableY(x);
      const slope = cableY(Math.min(width - 3, x + 1)) - cableY(Math.max(2, x - 1));
      scenery(s, x, y, slope > 0 ? "╲" : slope < 0 ? "╱" : "─", 166);
      if (x % 2 === 0) for (let hanger = y + 1; hanger < deckY; hanger += 1) scenery(s, x, hanger, "│", 124);
      const headlight = mod(x - Math.floor(tick * 0.5), 11) === 0;
      const taillight = mod(x + Math.floor(tick * 0.5), 17) === 0;
      scenery(s, x, deckY, "▀", headlight ? WHITE : taillight ? 196 : 160);
      const wave = mod(x + y + Math.floor(tick * 0.3), 6);
      scenery(s, x, ground, wave < 3 ? "~" : "-", wave === 0 ? 159 : wave < 3 ? 38 : 24);
    }
    for (const tower of [leftTower, rightTower]) {
      for (let y = towerTop - 1; y <= ground; y += 1) {
        const brace = (y - towerTop) % 2 === 0;
        scenery(s, tower, y, brace ? "▓" : "█", brace ? 202 : 160);
        scenery(s, tower + 1, y, brace ? "▓" : "█", brace ? 202 : 160);
      }
    }
    // Fog rolls through last, so it hides parts of the bridge.
    for (let y = towerTop - 2; y <= deckY; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        if (inFog(x, y, tick, 1.1)) scenery(s, x, y, inFog(x, y, tick, 1.5) ? "▒" : "░", inFog(x, y, tick, 1.5) ? 250 : 245);
      }
    }
  },
  letter(s, x, y) {
    const { artTop, artHeight, artWidth, centerX, width, isLetter } = s.layout;
    const { tick, fragment } = s;
    if (fragment > 0) {
      const steel = hash(x, y, 18);
      if (!s.leaving) {
        // Sections are lowered on their hangers along the cable's curve, the ends first.
        const span = ((x - centerX) / (artWidth / 2 + 1)) ** 2;
        const lowering = stagger(fragment, span);
        if (lowering > 0) {
          const outputY = y - Math.round(lowering * (6 + 3 * (1 - span)));
          s.paint(x, outputY, lowering > 0.4 ? "▒" : "▓", lowering > 0.4 ? 166 : 202);
          if (!isLetter(x, y - 1) && !isLetter(x, y - 2)) s.paint(x, outputY - 1, "│", 124);
          return;
        }
      } else {
        // The fog bank rolls in from the left and swallows the lettering.
        const fogged = stagger(fragment, x / width * 0.7 + steel % 4 / 13, 1.5);
        if (fogged > 0.85 && steel % 2) return;
        if (fogged > 0) {
          const outputX = x + Math.round(fogged * (4 + (steel >>> 3) % 5));
          s.paint(outputX, y, fogged > 0.66 ? "░" : fogged > 0.33 ? "▒" : "▓", fogged > 0.66 ? 245 : fogged > 0.33 ? 250 : 255);
          return;
        }
      }
    }
    const fog = inFog(x, y, tick, 1.35);
    const shade = depth(y, artTop, artHeight);
    s.paint(x, y, fog ? "▓" : "█", fog ? 255 : shade < 0.3 ? 208 : shade < 0.75 ? 202 : 160);
  },
};

/** Half-widths of the tower's setbacks, from street level up to the crown. */
const EMPIRE_TIERS = [6, 6, 4, 4, 3, 3, 2, 1];
const EMPIRE_CROWN_LIGHTS = [196, WHITE, 33];
/** Windows switch on and off slowly, each on its own schedule. */
const windowLit = (x: number, y: number, tick: number) =>
  hash(x, y, 19 + Math.floor((tick + hash(x, y, 3) % 40) / 40)) % 3 === 0;

const empireState: Scene = {
  name: "Empire State",
  palette: [17, 60, 67, 110, 178, 220, 226, 196, 33, 231],
  ink: 220,
  // Office windows flicker around the frame while elevators climb the sides.
  border(cell, { x, y, width, edge, top, horizontal, corner }, tick) {
    const elevator = !horizontal && mod(y + Math.floor(tick * 0.5), 12) < 2;
    const beacon = top && Math.abs(x - (width - 1) / 2) < 1;
    const lit = hash(edge, Math.floor((tick + edge * 7) / 14), 19) % 4 === 0;
    cell.fg = beacon ? (mod(tick, 20) < 10 ? 196 : 88) : elevator ? WHITE : lit ? 220 : 60;
    if (!corner && beacon) cell.char = "*";
    else if (!corner && elevator) cell.char = "▓";
  },
  backdrop(s) {
    const { width, footerTop, centerX } = s.layout;
    const { tick } = s;
    const ground = footerTop - 2;
    for (let y = 2; y < ground - 5; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const star = hash(x, y, 19);
        if (star % 61 === 0) scenery(s, x, y, "·", mod(tick + star, 20) < 3 ? WHITE : 110);
      }
    }
    // A low skyline of four-wide blocks with a gap between each.
    for (let x = 2; x < width - 2; x += 1) {
      if (x % 5 === 4) continue;
      const floors = 2 + hash(Math.floor(x / 5), 0, 19) % 4;
      for (let y = ground - floors + 1; y <= ground; y += 1) {
        if (windowLit(x, y, tick)) scenery(s, x, y, "▄", 220, 236);
        else scenery(s, x, y, "█", 236);
      }
    }
    const cx = Math.round(centerX);
    EMPIRE_TIERS.forEach((half, floor) => {
      const y = ground - floor;
      const crown = floor >= EMPIRE_TIERS.length - 2;
      for (let x = cx - half; x <= cx + half; x += 1) {
        if (crown) scenery(s, x, y, "▓", cycle(EMPIRE_CROWN_LIGHTS, Math.floor(tick / 30)));
        else if (x !== cx && windowLit(x, y, tick)) scenery(s, x, y, "▄", 220, 60);
        else scenery(s, x, y, "█", x === cx ? 110 : (x - cx) % 2 ? 60 : 67);
      }
    });
    const spire = ground - EMPIRE_TIERS.length;
    scenery(s, cx, spire, "│", 110);
    scenery(s, cx, spire - 1, "│", 110);
    scenery(s, cx, spire - 2, "*", mod(tick, 20) < 10 ? 196 : 88);
  },
  letter(s, x, y) {
    const { artTop, fontHeight } = s.layout;
    const { tick, fragment } = s;
    const relativeY = y - artTop;
    // Floors above the base of this line of lettering.
    const floor = fontHeight - 1 - relativeY % (fontHeight + 1);
    if (fragment > 0) {
      if (!s.leaving) {
        // Each column goes up like a tower: a steel frame climbs floor by floor, then lights.
        const unbuilt = stagger(fragment, hash(x, 0, 19) % 8 / 7, 0.6);
        if (unbuilt > 0) {
          const built = (1 - unbuilt) * (fontHeight + 1);
          if (floor > built) return;
          s.paint(x, y, floor > built - 1 ? "┼" : "▒", floor > built - 1 ? 110 : 67);
          return;
        }
      } else {
        // The lights go out and each column sinks back into the skyline.
        const sinking = stagger(fragment, hash(x, 1, 19) % 8 / 7, 0.6);
        if (sinking > 0) {
          const drop = Math.round(sinking * (fontHeight + 1));
          if (drop > floor) return;
          s.paint(x, y + drop, sinking > 0.4 ? "▒" : "░", sinking > 0.4 ? 60 : 178);
          return;
        }
      }
    }
    const elevator = mod(relativeY + Math.floor(tick * 0.3), 12) === 0;
    const dark = hash(x, y, Math.floor(tick / 12)) % 9 === 0;
    s.paint(x, y, elevator ? "▓" : "█", elevator ? WHITE : dark ? 178 : 220);
  },
};

const SUNSET_LETTERS = [135, 171, 205, 211, 216, 222, 227];
const SUNSET_SKY = [54, 90, 126, 162, 198, 204, 209, 215];
const PALM_FRONDS = ["▄▀▀▄ ▄▀▀▄", "▀  ▀█▀  ▀"];

/** A leaning palm: the trunk curves up from (x, base) to its crown, which sways. */
function palm(s: Stage, x: number, base: number, tall: number, lean: number, trunk: number, fronds: number) {
  const sway = Math.round(Math.sin(s.tick * 0.08 + x));
  for (let step = 0; step <= tall; step += 1) {
    scenery(s, x + Math.round(lean * (step / tall) ** 2), base - step, lean < 0 ? "▐" : "▌", trunk);
  }
  scenerySprite(s, x + lean - 4 + sway, base - tall - 2, PALM_FRONDS, fronds);
}

const oahuSunset: Scene = {
  name: "Oahu Sunset",
  palette: [54, 90, 126, 162, 198, 204, 209, 215, 221, 227, 31, 38],
  ink: 204,
  // The sky's colors run down the sides into surf rolling along the bottom rail.
  border(cell, { x, y, height, edge, bottom, corner }, tick) {
    const surf = bottom && mod(x + Math.floor(tick * 0.4), 7) < 3;
    const glint = mod(edge - tick, 31) < 2;
    cell.fg = bottom ? (surf ? 159 : 38) : glint ? 227 : SUNSET_SKY[Math.min(SUNSET_SKY.length - 1, Math.floor(y / height * SUNSET_SKY.length))];
    if (!corner && bottom) cell.char = surf ? "~" : "-";
    else if (!corner && glint) cell.char = "▒";
  },
  backdrop(s) {
    const { width, footerTop, centerX } = s.layout;
    const { tick } = s;
    const narrow = width < 56;
    const ground = footerTop - 2;
    const horizon = ground - 3;
    // Thin pink clouds drift across the top of the sky.
    for (let cloud = 0; cloud < 3; cloud += 1) {
      const start = mod(hash(cloud, 0, 20) + Math.floor(tick * (0.1 + cloud * 0.04)), width + 12) - 10;
      for (let dx = 0; dx < 6 + cloud * 2; dx += 1) scenery(s, start + dx, 2 + cloud, dx % 4 === 3 ? "░" : "▒", cloud % 2 ? 175 : 168);
    }
    for (let x = 2; x < width - 2; x += 1) {
      if (hash(x, 0, 20) % 3 === 0) scenery(s, x, horizon, "░", 209);
      if (hash(x, 1, 20) % 4 === 0) scenery(s, x, horizon - 1, "░", 204);
      if (hash(x, 2, 20) % 6 === 0) scenery(s, x, horizon - 2, "·", 162);
    }
    // The sun sinks into the sea over the course of the style.
    const sunX = Math.round(narrow ? centerX : width * 0.4);
    const sunY = horizon - 2 + tick / 60;
    for (let y = horizon - 5; y <= horizon; y += 1) {
      for (let x = sunX - 6; x <= sunX + 6; x += 1) {
        if (((x - sunX) / 6) ** 2 + ((y - sunY) / 3) ** 2 <= 1) scenery(s, x, y, "█", y < sunY - 1 ? 227 : y < sunY + 1 ? 221 : 214);
      }
    }
    for (let y = horizon + 1; y <= ground; y += 1) {
      for (let x = 2; x < width - 2; x += 1) {
        const inReflection = Math.abs(x - sunX) <= 5 - (y - horizon);
        const wave = mod(x + y * 3 + Math.floor(tick * 0.3), 6);
        if (inReflection) scenery(s, x, y, hash(x, y, Math.floor(tick / 3)) % 2 ? "▓" : "▒", wave < 3 ? 221 : 208);
        else scenery(s, x, y, wave === 0 ? "~" : wave < 3 ? "▒" : "░", wave === 0 ? 159 : wave < 3 ? 38 : 31);
      }
    }
    // Diamond Head: a long ridge with a notched crater rim, catching the last light.
    const headStart = Math.round(width * 0.62);
    const headSpan = width - 3 - headStart;
    for (let x = headStart; x < width - 2; x += 1) {
      const along = (x - headStart) / headSpan;
      const rise = Math.round(Math.min(along * 12, 4, 1.5 + (1 - along) * 6) - (Math.abs(along - 0.55) < 0.08 ? 1 : 0) + (hash(x, 3, 20) % 3 === 0 ? 0.4 : 0));
      for (let y = horizon - rise + 1; y <= horizon; y += 1) {
        scenery(s, x, y, y === horizon - rise + 1 ? "▄" : "█", y === horizon - rise + 1 ? 131 : 237);
      }
    }
    for (let x = 2; x < width * 0.3 + Math.sin(tick * 0.1) * 2; x += 1) scenery(s, x, ground, "▄", x % 3 ? 180 : 222);
    palm(s, narrow ? 4 : 6, ground, 6, 3, 94, 28);
    if (!narrow) palm(s, 15, ground, 4, -2, 94, 22);
  },
  letter(s, x, y) {
    const { artTop, artHeight, width } = s.layout;
    const { tick, fragment } = s;
    const gradient = (row: number) => SUNSET_LETTERS[Math.round(depth(row, artTop, artHeight) * (SUNSET_LETTERS.length - 1))];
    if (fragment > 0) {
      if (!s.leaving) {
        // A wave rolls in from the left and leaves the lettering behind as its foam settles.
        const surf = stagger(fragment, 1 - x / width, 1.5);
        if (surf > 0) {
          const outputX = x - Math.round(surf * 8);
          const outputY = y + Math.round(surf * surf * 4 - Math.sin(surf * Math.PI) * 2);
          s.paint(outputX, outputY, surf > 0.6 ? "~" : surf > 0.3 ? "░" : "▒", surf > 0.6 ? 38 : surf > 0.3 ? 159 : WHITE);
          return;
        }
      } else {
        // The lettering sets like the sun, sinking below its own horizon and leaving a shimmer.
        const setting = clamp(fragment * 1.1 + Math.sin(x * 0.5) * 0.08, 0, 1);
        if (setting > 0) {
          const horizon = artTop + artHeight - 1;
          const outputY = y + Math.round(setting * (artHeight + 1));
          if (outputY <= horizon) s.paint(x, outputY, setting > 0.5 ? "░" : "▒", setting > 0.5 ? 126 : gradient(outputY));
          else if (outputY <= horizon + 2 && hash(x, outputY, tick) % 2) s.paint(x, outputY, "~", 208);
          return;
        }
      }
    }
    const shimmer = mod(x + Math.round(Math.sin(y * 0.9 + tick * 0.15) * 2) - Math.floor(tick * 0.4), 23) < 2;
    s.paint(x, y, shimmer ? "▓" : "█", shimmer ? WHITE : gradient(y));
  },
};

const FLAG_BLUE = 33;
const CLOUD = ["  ▄▄▄▄  ", "▄██████▄"];

const salvadoreanVista: Scene = {
  name: "Salvadorean Vista",
  palette: [22, 28, 34, 70, 27, 33, 117, 220, 231],
  ink: 33,
  // Blue, white, and blue bands like the flag, with clouds drifting along the rails.
  border(cell, { y, height, edge, bottom, horizontal, corner }, tick) {
    const cloud = mod(edge - Math.floor(tick * 0.5), 19) < 3;
    const cityLight = bottom && hash(edge, Math.floor((tick + edge * 5) / 10), 21) % 5 === 0;
    const band = horizontal || y < height / 3 || y >= height * 2 / 3 ? FLAG_BLUE : WHITE;
    cell.fg = cityLight ? 220 : cloud ? (band === WHITE ? 117 : WHITE) : band;
    if (!corner && cityLight) cell.char = "·";
    else if (!corner && cloud) cell.char = "░";
  },
  backdrop(s) {
    const { width, footerTop } = s.layout;
    const { tick } = s;
    const ground = footerTop - 2;
    const crater = width * 0.4;
    const peak = width * 0.74;
    for (let x = 2; x < width - 2; x += 1) {
      // El Boquerón is a broad dome with a notched crater; El Picacho is the sharp peak beside it.
      const dome = 5.5 * (1 - ((x - crater) / (width * 0.36)) ** 2) - (Math.abs(x - crater) < width * 0.05 ? 1 : 0);
      const picacho = 7 - Math.abs(x - peak) / (width * 0.023);
      const rise = Math.floor(Math.max(dome, picacho, 1 + Math.sin(x * 0.3)));
      const ridge = ground - rise;
      for (let y = ridge; y < ground; y += 1) {
        const forest = hash(x, y, 21);
        if (y === ridge) scenery(s, x, y, Math.abs(x - peak) < 1 ? "▲" : "▄", 70);
        else scenery(s, x, y, forest % 5 === 0 ? "▒" : "▓", y === ridge + 1 ? 34 : forest % 5 === 0 ? 22 : 28);
      }
      // San Salvador's lights twinkle at the volcano's foot.
      const light = hash(x, 0, 21 + Math.floor((tick + hash(x, 1, 21) % 12) / 12));
      scenery(s, x, ground, light % 3 === 0 ? "·" : "▄", light % 3 === 0 ? (light % 2 ? 220 : WHITE) : 238);
      if (rise > 1 && light % 11 === 0) scenery(s, x, ground - 1, "·", 220);
    }
    for (let cloud = 0; cloud < (width < 56 ? 2 : 4); cloud += 1) {
      const x = mod(hash(cloud, 0, 21) + Math.floor(tick * (0.12 + cloud % 2 * 0.06)), width + 14) - 10;
      scenerySprite(s, x, ground - 8 + cloud % 3, CLOUD, cloud % 2 ? 252 : WHITE);
    }
  },
  letter(s, x, y) {
    const { artTop, artHeight, fontHeight, centerX, width } = s.layout;
    const { tick, fragment } = s;
    const relativeY = y - artTop;
    if (fragment > 0) {
      const rock = hash(Math.floor(x / 2), Math.floor(y / 2), 21);
      if (!s.leaving) {
        // The lettering erupts from a crater below it and arcs up into place as it cools.
        const airborne = stagger(fragment, rock % 8 / 7, 0.7);
        if (airborne > 0) {
          const outputX = x + Math.round((centerX - x) * airborne * 0.85);
          const outputY = y + Math.round((artTop + artHeight + 3 - y) * airborne * 0.85 - Math.sin(airborne * Math.PI) * 3);
          s.paint(outputX, outputY, airborne > 0.6 ? "*" : airborne > 0.3 ? "▒" : "▓", airborne > 0.6 ? 196 : airborne > 0.3 ? 208 : 226);
          return;
        }
      } else {
        // It breaks up into ash that drifts off on the wind.
        const ash = stagger(fragment, rock % 8 / 14 + (1 - x / width) * 0.5);
        if (ash > 0.8 && rock % 3 === 0) return;
        if (ash > 0) {
          const outputX = x + Math.round(ash * (5 + (rock >>> 4) % 6));
          const outputY = y - Math.round(ash * (2 + (rock >>> 8) % 3));
          s.paint(outputX, outputY, ash > 0.6 ? "·" : ash > 0.3 ? "░" : "▒", ash > 0.6 ? 245 : ash > 0.3 ? 250 : 252);
          return;
        }
      }
    }
    // Each line of lettering is a flag: blue, white, blue.
    const row = relativeY % (fontHeight + 1);
    const white = row >= fontHeight / 3 && row < fontHeight * 2 / 3;
    const cloud = mod(x + relativeY - Math.floor(tick * 0.3), 29) < 2;
    s.paint(x, y, cloud ? "▓" : "█", cloud ? 117 : white ? WHITE : FLAG_BLUE);
  },
};

const NEON_PINK = 199;
const NEON_TEAL = 51;
const VICE_LETTERS = [129, 165, 201, 199, 204, 209, 215];
/** The sun's color from top to bottom, one per half row. */
const VICE_SUN = [229, 228, 227, 221, 215, 209, 204, 198, 199, 199, 163, 163];
const VICE_CAR = ["  ▄▄▄▄  ", "▄██████▄", " ●    ● "];

/** Half the width in cells of a sun `radius` half rows tall; half a cell is nearly square, so this keeps it round. */
const viceSunReach = (radius: number) => radius * 0.875;

/**
 * A round neon sun resting on the horizon. Each cell holds two pixels, the upper and lower half of a "▀",
 * which doubles its vertical resolution. Dark slits open partway down and widen as they slide to the road.
 */
function viceSun(s: Stage, horizon: number, radius: number) {
  const { centerX } = s.layout;
  const { tick } = s;
  const pixels = VICE_SUN.length;
  const top = horizon + 1 - pixels / 2;
  const reach = viceSunReach(radius);
  const slide = Math.floor(tick / 6);
  const glow = 1.27 + Math.sin(tick * 0.1) * 0.06;
  const distance = (x: number, pixel: number) => Math.hypot((x - centerX) / reach, (pixel + 0.5 - radius) / radius);
  // The color of one pixel of the disc, or 0 where a slit or the sky shows.
  const color = (x: number, pixel: number) => {
    if (distance(x, pixel) > 1) return 0;
    const slit = pixel >= 4 && mod(pixel - slide, 4) < (pixel < 8 ? 1 : 2);
    return slit ? 0 : VICE_SUN[pixel];
  };
  for (let y = top; y <= horizon; y += 1) {
    const pixel = (y - top) * 2;
    for (let x = Math.ceil(centerX - reach * 1.4); x <= centerX + reach * 1.4; x += 1) {
      const upper = color(x, pixel);
      const lower = color(x, pixel + 1);
      if (upper && lower) scenery(s, x, y, "▀", upper, lower);
      else if (upper || lower) scenery(s, x, y, upper ? "▀" : "▄", upper || lower);
      else if (distance(x, pixel) > 1 && distance(x, pixel + 1) > 1) {
        const away = distance(x, pixel + 0.5);
        if (away < glow) scenery(s, x, y, "░", away < 1.13 ? 90 : 53);
      }
    }
  }
  // Its light breaks up on the wet road.
  for (let x = Math.ceil(centerX - reach); x <= centerX + reach; x += 1) {
    const edge = Math.abs(x - centerX) / reach;
    scenery(s, x, horizon + 1, "─", edge < 0.6 ? 209 : 199);
    if (hash(x, Math.floor(tick / 4), 22) % 4 > edge * 3) scenery(s, x, horizon + 2, "─", edge < 0.5 ? 199 : 127);
  }
}

const leonidaVice: Scene = {
  name: "Leonida Vice",
  palette: [53, 91, 127, 163, 199, 205, 209, 215, 227, 44, 51],
  ink: 199,
  // Pink and teal neon tubes chase around the frame and flicker.
  border(cell, { edge, corner }, tick) {
    const tube = mod(edge - tick, 16);
    const dead = hash(Math.floor((edge - tick) / 8), Math.floor(tick / 3), 22) % 13 === 0;
    cell.fg = tube === 0 ? WHITE : dead ? 53 : tube < 8 ? NEON_PINK : NEON_TEAL;
    if (!corner && tube === 0) cell.char = "▓";
  },
  backdrop(s) {
    const { width, footerTop, centerX } = s.layout;
    const { tick } = s;
    const narrow = width < 56;
    const ground = footerTop - 2;
    const horizon = ground - 3;
    for (let x = 3; x < width - 3; x += 9) {
      const star = hash(x, 0, 22);
      scenery(s, x + star % 4, 2 + star % 3, mod(tick + star, 24) < 4 ? "✦" : "·", 213);
    }
    const sunRadius = narrow ? 7.5 : 8.75;
    // Low hotels flank the sun, trimmed in neon that sometimes cuts out.
    for (let x = 2; x < width - 2; x += 1) {
      if (Math.abs(x - centerX) <= viceSunReach(sunRadius) + 2 || x % 6 === 5) continue;
      const block = Math.floor(x / 6);
      const floors = 1 + hash(block, 1, 22) % 3;
      const dead = hash(block, Math.floor(tick / 5), 22) % 7 === 0;
      for (let y = horizon - floors; y <= horizon; y += 1) {
        if (y === horizon - floors) scenery(s, x, y, "▀", dead ? 53 : block % 2 ? NEON_PINK : NEON_TEAL, 53);
        else scenery(s, x, y, "▓", hash(x, y, 22) % 5 === 0 ? 91 : 53);
      }
    }
    for (let x = 2; x < width - 2; x += 1) {
      scenery(s, x, horizon + 1, "─", 44);
      if (mod(x - tick, 6) < 3) scenery(s, x, ground, "═", NEON_PINK);
    }
    viceSun(s, horizon, sunRadius);
    palm(s, narrow ? 4 : 7, ground, narrow ? 5 : 6, 2, 127, 163);
    palm(s, width - (narrow ? 5 : 8), ground, narrow ? 4 : 5, -2, 127, 163);
    // A car cruises the strip, trailing its tail lights.
    const carX = mod(Math.floor(tick * 1.2), width + 24) - 12;
    for (let trail = 1; trail <= 5; trail += 1) scenery(s, carX - trail, ground - 1, "═", trail < 3 ? 196 : 89);
    scenery(s, carX + 8, ground - 1, "─", 227);
    scenery(s, carX + 9, ground - 1, "─", 221);
    scenerySprite(s, carX, ground - 2, VICE_CAR, NEON_TEAL);
  },
  letter(s, x, y) {
    const { artTop, artHeight, fontWidth, isLetter } = s.layout;
    const { tick, fragment } = s;
    const relativeY = y - artTop;
    const shade = depth(y, artTop, artHeight);
    if (fragment > 0) {
      if (!s.leaving) {
        // Each row streaks in from the left, slanted like italics, with speed lines behind it.
        const speed = stagger(fragment, hash(relativeY, 0, 22) % 6 / 8);
        if (speed > 0) {
          const outputX = x - Math.round(speed * (14 + relativeY % 3 * 4)) + Math.round((1 - shade) * speed * 4);
          s.paint(outputX, y, speed > 0.5 ? "═" : "▒", speed > 0.5 ? NEON_TEAL : 87);
          if (!isLetter(x - 1, y)) {
            s.paint(outputX - 1, y, "─", 44);
            s.paint(outputX - 2, y, "─", 37);
          }
          return;
        }
      } else {
        // The sign shorts out letter by letter, and what still glows peels away to the right.
        const sign = Math.floor(x / (fontWidth + 1));
        const failing = stagger(fragment, hash(sign, 1, 22) % 8 / 7);
        if (failing > 0) {
          if (hash(sign, Math.floor(tick / 2), 22) % 3 === 0) return;
          const outputX = x + Math.round(failing * failing * 12);
          s.paint(outputX, y, failing > 0.5 ? "░" : "▒", failing > 0.5 ? 91 : 163);
          if (!isLetter(x - 1, y)) s.paint(outputX - 1, y, "─", NEON_PINK);
          return;
        }
      }
    }
    const scan = mod(x - Math.floor(tick * 0.9), 31) < 2;
    s.paint(x, y, scan ? "▓" : "█", scan ? WHITE : VICE_LETTERS[Math.round(shade * (VICE_LETTERS.length - 1))]);
  },
};

export const SCENES: readonly Scene[] = [
  chromaticFrame, dissolveMosaic, clockSweep, prismaticWave, risingFlames, gemGlow, matrix, snowFall, autumnLeaves,
  theCosmos, spaceInvaders, pacman, thunderStorm, pendulum, mayanRuins, candlesInTheDark, earthGlobe,
  utahArches, goldenGate, empireState, oahuSunset, salvadoreanVista, leonidaVice,
];
