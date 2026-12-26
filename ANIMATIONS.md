# ANSI animation design guide

This is the quality bar for the animated styles ("scenes") of the home page banner, and for any change to an existing one. Read it before adding or editing a scene in `Portfolio-Client/src/Components/Portfolio/ansiScenes.ts`. [ARCHITECTURE.md](ARCHITECTURE.md) explains how the engine is wired; this guide explains what a good scene looks like and how to prove yours is one.

The guide was written after twelve of the seventeen scenes had to be reworked because their intros and outros were much weaker than the best five. The rules below are what separated the two groups.

## What a scene is

A scene is one object in `SCENES` with a palette and three painters. Every frame is a pure function of `(style, name, tick, columns)`.

| Part | Painter | What it draws |
|---|---|---|
| Border | `border(cell, spot, tick, palette)` | One perimeter cell at a time. Also drives the page frame around the whole site. |
| Backdrop | `backdrop(stage)` | Scenery behind and around the name. |
| Lettering | `letter(stage, x, y)` | One pixel of the block letters, called once per lit pixel. |
| Footer name | `nameColor(stage, x)` (optional) | Color of the exact name under the artwork. |

A style plays for `STYLE_TICKS` (180 ticks, 9 seconds). The tick counter restarts at 0 for each style. The lettering is in transition for the first and last `TRANSITION_TICKS` (11 ticks, 0.55 seconds):

- `stage.fragment` is 1 on the first and last tick and falls linearly to 0 while the lettering is whole.
- `stage.leaving` is false during the intro and true during the outro.
- Reduced motion renders one fixed frame (`STILL_TICK`, with `fragment` 0).

## The quality bar

The reference scenes are Matrix, Clock sweep, The Cosmos, Dissolve mosaic, and Candles in the dark. A new scene must be at least as strong as these on every point below.

### 1. The transition is an event from the theme

Ask what would physically bring this name into the scene and what would take it away, then animate that. Matrix letters rain down into place. Snow piles up and later thaws. Ruins are built block by block and later crumble. A transition that could be pasted into any other scene unchanged is not good enough.

Jitter is not a transition. Moving each pixel one or two cells by a hash was the single most common weakness in the reworked scenes: at 20 frames a second it reads as noise, not as motion.

### 2. The lettering really breaks apart

At full `fragment` the name must not be readable as solid block letters. Aim for all of the following:

- **Distance:** pieces travel at least 3 cells, and usually 5 to 10. Horizontal travel needs roughly twice the cells of vertical travel to look the same, because cells are about twice as tall as they are wide.
- **Coherent direction:** pieces move along something the theme defines (down, radially, downwind, around a globe), not in independent random directions.
- **Material change:** pieces change glyph and color while in flight, then become `█` when they land. Leaves, flakes, embers, shards, and shaded `▓▒░` steps all work. Displacing solid `█` blocks alone looks like a glitch.
- **Thinning:** dropping some pieces near full `fragment` makes a dissolve read as a dissolve.

The test "every style breaks most of its lettering apart on the way in and on the way out" enforces a floor: fewer than half of the settled letter cells may still be solid on tick 1 and on tick 178. Lighting-based scenes like Candles in the dark are the exception and need their own test instead.

### 3. Pieces are staggered

When every pixel moves by the same share of `fragment`, the whole name slides as one rigid shape. Use `stagger(fragment, order, spread)` so pieces settle one after another: bottom rows first for things that pile up, left to right for a sweep, a hash per column or cluster for an organic look. Group pixels into clusters (for example `Math.floor(x / 3), Math.floor(y / 2)`) when the theme has chunks such as tiles, shards, or stone blocks.

### 4. Intro and outro are designed separately

Use `stage.leaving` when the theme has a different way of arriving and leaving: flames lift the name out of the fire, then burn it to embers. Playing the intro backwards is acceptable only when that is what the theme would do, as with a wave flattening or a split image converging.

### 5. The settled state stays alive and readable

Between transitions the name must be legible on every frame and still feel part of the scene: a moving highlight, a color cycle tied to the scene's motion, or a sway of at most one cell. Keep `fragment === 0` behavior separate from the transition code so one cannot leak into the other.

### 6. One idea, carried by all three painters

Border, backdrop, and lettering should share one motion and one palette. If the backdrop sweeps clockwise, the border and the lettering highlight sweep with it at the same rate. Pick six to nine palette colors that belong together, plus white for highlights, and use each scene's own colors for its transition.

### 7. Scenery has a subject

A good backdrop has something recognizable and moving in it (a ship, a pendulum, a mountain range, a globe), not only a texture. It must survive the 30- and 40-column layouts: draw fewer or smaller subjects there instead of letting them clip.

## Rules the engine relies on

- **Deterministic:** use `hash(x, y, seed)` for randomness, never `Math.random()` or the clock. The same inputs must produce the same frame.
- **No Latin letters in the artwork:** tests reject any `A–Z` or `a–z` outside the footer name, title, and links. Use box-drawing, block, and symbol glyphs.
- **Stay in the stage:** scenery covers columns 2 to `width - 3` and rows 2 to `footerTop - 2`. Use `paintBehind` and `sprite` for scenery, because they keep clear of the lettering and the footer. Use `paint` for lettering.
- **Leave the footer alone:** the exact name, the "Software Engineer" title, and the profile links are painted after the scene and must stay visible on every frame, including mid-transition.
- **Corners keep their glyph:** only restyle non-corner border cells.
- **Negative values:** use `mod`, not `%`, when a value can go below zero.
- **Glyph width:** prefer glyphs already used by other scenes. The banner and page border use a bundled subset of DejaVu Sans Mono 2.37 (`--ansi-font` in `App.css`). The regular file covers U+0020-007E, U+00A0-024F, U+2010-2027, U+20AC, U+2190-21FF, and U+2500-27BF; the bold file covers the same text without the symbol blocks. For a symbol outside those ranges, rebuild the subset from the original font with `pyftsubset DejaVuSansMono.ttf --unicodes=<ranges> --flavor=woff2 --no-hinting`. Anything the font lacks comes from a fallback font with a different width; `AnsiFrameRows` holds such symbols to a single cell so the row stays aligned, but a wide one still overlaps its neighbours.
- **Cost:** `letter` runs for every lit pixel on every tick and `backdrop` often loops over the whole stage. Keep both free of allocation and precompute per-frame values once.
- **Do not change engine timing** (`TICK_MS`, `STYLE_TICKS`, `TRANSITION_TICKS`) or the `Scene` contract to suit one scene. If a scene truly needs more from the engine, add an optional capability that leaves the others untouched, as `leaving` and `nameColor` do.

## Adding a scene

1. Add the scene object to `ansiScenes.ts` and append it to `SCENES`. Appending keeps existing style indexes stable.
2. Set its `ink`, the color of the links, the name prompt, and page controls. It must be a color the scene's own border shows, with at least 4.5:1 contrast on black; a test checks both.
3. Update the tests in `AsciiBanner.test.tsx` that list every style or count them, and add a focused test for what makes the scene recognizable (its subject, its colors, and anything it must never do).
4. Check `BbsPageFrame`, which draws the scene's border around the page at a much larger size.
5. Update ARCHITECTURE.md only if the engine or the `Scene` contract changed.

## Proving it

Passing tests does not show that an animation looks good. Before handing off:

1. **Run the tests** from `Portfolio-Client/` on Node 20 or newer: `CI=true npm test -- --watch=false`.
2. **Read the frames.** Dump `frameText(renderAnsiFrame(style, name, tick, columns))` for ticks 1, 4, 7, 12, 90, 173, 176, and 178 at 40, 72, and 120 columns in a throwaway test, and delete it afterwards. Check that tick 1 is unrecognizable, tick 7 is clearly resolving, tick 12 is whole, and the outro is as strong as the intro.
3. **Watch it.** Run `npm start`, press Ctrl/Cmd+Shift+B on the banner to open the style controls, and click the style to replay its intro. Clicking Pause a moment later freezes a transition frame for a screenshot. The outro starts about 8.5 seconds after the click.
4. **Check reduced motion** still shows a whole, legible name.

In the handoff, say which of these you did. If you only read text frames and never watched the scene play, say so.
