# Portfolio architecture

This document describes the code in this checkout. See [AGENTS.md](AGENTS.md) for the working conventions. The root `README.md` and `docker-compose.yml` describe an earlier full-stack deployment, but the backend, database scripts, and Nginx configuration are absent here. The application available to build from this repository is the React client in `Portfolio-Client/`.

## Client structure and request flow

`Portfolio-Client/` is a Create React App project using React 18, TypeScript, React Router 6, Redux Toolkit, Axios, and Bootstrap. `src/index.tsx` mounts the Redux provider and browser router. `src/App.tsx` owns the route tree:

| Route | View | Layout |
| --- | --- | --- |
| `/` | `Views/Home.tsx` | Portfolio |
| `/login` | `Views/Login.tsx` | Portfolio |
| `/profile` | `Views/Profile.tsx` | Portfolio |
| `/game` | `Views/Game.tsx` | Portfolio |
| `/moodboard` | `Views/BlogPosts.tsx` | Portfolio |
| `/innerspace` | `Views/InnerSpace.tsx` | Portfolio |
| `/terminal` | `Views/The_Terminal/Terminal_Home.tsx` | Terminal |

The two layout components in `src/Components/UI/` render an `<Outlet />` without top navigation; the portfolio layout also renders a footer. Both layouts use a black background. `BbsPageFrame` surrounds each layout's route content while the footer remains outside it. The frame owns the outer ANSI border animation, which `src/Components/UI/AnsiBorder.tsx` draws around any positioned parent. On the home page, `AsciiBanner` reports its active style and frame to that border so both use the same glyph and color rules from `asciiFrames.ts`; without a banner, the border animates independently and keeps the last style shown. The frame also sets `--bbs-ink` to that style's `ink` color (`styleInk`), so the banner, the name prompt, and page controls such as the InnerSpace close link inherit it. The ANSI engine lives beside the banner in `src/Components/Portfolio/`: `asciiFrames.ts` is its public entry point (`renderAnsiFrame`, `renderAnsiBorderCell`, and the tick constants), `ansiScenes.ts` holds one object per animation style (palette, ink color, border, backdrop, and lettering painters) whose array position is the style index, `ansiStage.ts` defines the drawing surface and the `Scene` contract, `ansiLayout.ts` computes and caches the lettering and footer positions for a name and grid width, and `ansiCells.ts` has the cell type, the 256-color table, and terminal serialization. `AsciiBanner` owns the single animation clock: a reducer advances one tick every `TICK_MS` and moves to the next style after `STYLE_TICKS`, so pausing resumes mid-style. `AnsiFrameRows` renders the grid and skips rows that did not change between ticks, `fitAnsiFrame.ts` scales the font to the container (and scales the whole frame with a CSS transform when the browser's minimum font size stops the font from shrinking enough), and `AsciiBannerNameDialog` is the full-screen name prompt, which shares the page frame's width (`.bbs-screen`) and draws its border (`BbsBorder`); while the prompt is open the banner is still, so the frame's clock drives the border. `src/Views/` composes page content. Reusable portfolio cards and project presentations live in `src/Components/Portfolio/`; authentication and profile controls live under `src/Components/Auth/` and `src/Components/UserData/`. The home page renders `AsciiBanner` above its directly composed project cards. The former presentation card and its optional profile picture are no longer loaded. The Pixie Paint card paints its random checkerboard background on an HTML `<canvas>` sized from the card's client box (scaled by `devicePixelRatio`, redrawn on resize via `ResizeObserver`) rather than a CSS data-URI image; clicking the logo reshuffles the four tile colors. The PlumaPlot card computes its curves as SVG paths from the same list that fills its equation rows, and switches between a stacked and a side-by-side layout with a container query on the card's own width. `src/Components/Portfolio/Cards/ProjectsCard.tsx` is a separate API-backed project carousel, not the home page's current project list.

Global CSS is in `src/index.css` and `src/App.css`. Components also use Bootstrap classes, some local CSS, and shared class strings in `src/Styles/LayoutStyles.ts`. Images and fonts imported by components live in `src/Assets/` and `src/Fonts/`; files served by URL live in `public/`. `App.css` declares the bundled `ANSI Mono` face (a DejaVu Sans Mono subset, with its license beside it in `src/Fonts/`) and the `--ansi-font` stack that the banner, its name dialog, and the page border share; `AsciiBanner` refits its frame when the font finishes loading.

On the home page, `InnerSpaceMessenger` reveals a link at the bottom of the scrollable page. The `/innerspace` view shows a static teaser scene and caption, with a close link back to `/` that shares the `.bbs-close` style in `App.css` with the name prompt. Both pixel-art images are bundled from `src/Assets/`.

## State and external integrations

`src/Store/index.ts` configures the Redux store. Its `auth` slice in `src/Store/auth-slice.ts` holds the identity token, API bearer token, and optional user profile. The slice calls `src/Services/auth-service.ts` to exchange an identity token and invalidate a bearer token. Other view and component state stays local to React components.

Axios calls use relative `/api/...` paths. The client references authentication, comments, user data, image upload, and project-post endpoints. The request and data shapes are represented by their callers and `src/Models/`; there is no API implementation or schema in this repository. `Portfolio-Client/package.json` has a development `proxy` setting, but that setting does not supply an API. Features that depend on `/api` need a separately available service to be verified end to end.

The login and logout button components currently return empty containers, so the repository does not provide a working visible sign-in control. The login and profile pages and Redux auth flow should not be read as proof that sign-in is functional. User profile pictures are rendered from an external S3 URL.

The `/game` view uses `react-unity-webgl` to load the Cheat Squad build from `public/Build/` via `PUBLIC_URL`. Keep the loader, data, framework, and WebAssembly files together when updating that build.

## Build and deployment

`Portfolio-Client/package.json` defines `start`, `test`, and `build` scripts through `react-scripts`. The production output is `Portfolio-Client/build/`. `Portfolio-Client/.nvmrc` pins Node 20 for Netlify builds from the client directory, matching `.github/workflows/github-actions.yml`. That workflow runs `npm ci --legacy-peer-deps`, builds the client with `CI=false`, and deploys the output to Netlify on pushes to `main` or manual runs. `Portfolio-Client/netlify.toml` gives Netlify's Git-connected build the equivalent `CI='' npm run build` command and rewrites client-side routes to `index.html`. Deployment setup and required secrets are documented in `.github/workflows/README.md`.

The checked-in `docker-compose.yml` and `Portfolio-Client/dockerfile` are historical deployment artifacts, not the current GitHub Actions deployment path. The Netlify rewrite handles browser routes; it does not define a route or deployment for `/api`.
