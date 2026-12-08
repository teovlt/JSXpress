# JSXpress

A fullstack starter for showcase websites: a React front-end and an Express + MongoDB API that ship as **one Docker
stack**. It has no visual identity on purpose, so each real site gets its own.

## Stack

| | |
| --- | --- |
| Front-end | Vite 8, React 19, React Router 8, TypeScript 7, Tailwind CSS 4, shadcn/ui, i18next (fr / en), light / dark theme |
| API | Node 26, Express 5, Mongoose 9, zod 4. Node runs the TypeScript sources directly: no API build step |
| Database | MongoDB 8, in the same compose stack |
| Tooling | pnpm 12 workspace, Biome (lint + format), Vitest + supertest |

## Getting started

Requirements: Node 24 or later (26 LTS recommended), pnpm 12 (`npm install -g pnpm@12`), Docker.

```bash
git clone https://github.com/teovlt/jsxpress.git my-site
cd my-site
pnpm install
pnpm db     # MongoDB in Docker, on localhost:27017
pnpm dev    # front-end on http://localhost:5173, API on http://localhost:3000
```

In development Vite serves the front-end and forwards `/api` to the API. In production the API serves the built
front-end itself, on one port.

## Deploying to a VPS

### With Dokploy

1. **Create → Docker Compose**, point it at the repository, compose path `./compose.yaml`.
2. In **Advanced**, turn on **Isolated Deployment**: the stack gets its own network, which Traefik joins.
3. **Environment**: paste the lines you need from [`.env.example`](.env.example). An empty environment works.
4. **Domains**: add the domain on service `app`, port `3000`, HTTPS on.
5. **Deploy**. The app waits for MongoDB to be healthy, then reports healthy itself once it reaches the database.

### Without Dokploy

```bash
cp .env.example .env
docker compose up -d --build
```

The site answers on `http://127.0.0.1:3000`, from the VPS itself only (see
[`compose.override.yaml`](compose.override.yaml)). Put a reverse proxy with HTTPS in front, for example Caddy:
`example.com { reverse_proxy 127.0.0.1:3000 }`.

### What runs

| Service | Role | Reachable from |
| --- | --- | --- |
| `app` | API under `/api`, built site for every other path, health check on `/healthz` | the reverse proxy, port 3000 |
| `mongo` | MongoDB 8. Its data lives in the `mongo-data` volume and survives redeploys | the `app` service only |

`docker compose down` keeps the data; `docker compose down -v` **deletes the database**.

## Environment variables

All of them are optional: the defaults run the stack as it is.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `3000` | Port the app listens on in its container |
| `MONGODB_URI` | the stack's `mongo` service (`mongodb://localhost:27017/jsxpress` in development) | Set it only to use an external database |
| `TRUST_PROXY` | `1` in Docker, `0` in development | Number of reverse proxies in front of the app, so `req.ip` is the visitor's |
| `APP_PORT`, `MONGO_PORT` | `3000`, `27017` | Host ports of a plain `docker compose up` (local only) |

## Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Front-end and API with hot reload |
| `pnpm db` | Start MongoDB alone in Docker |
| `pnpm build` | Type-check and build the front-end to `dist/` |
| `pnpm typecheck` | Type-check the front-end and the API |
| `pnpm test` | API tests |
| `pnpm lint` / `pnpm format` | Biome check / fix |

## Project structure

```
src/                    front-end
 ├─ components/ui/      shadcn components (pnpm dlx shadcn add <name>)
 ├─ components/customs/ navbar, footer, theme and language switchers
 ├─ locales/            fr.json, en.json
 ├─ pages/              one folder per page
 ├─ router/routes.tsx   the pages and their URLs
 └─ styles/index.css    every color, radius and font of the site
server/
 ├─ src/app.ts          Express app (API + built site)
 ├─ src/config/env.ts   every environment variable, validated at startup
 ├─ src/routes/         API routes, mounted under /api
 └─ tests/
Dockerfile              one image: API + built front-end
compose.yaml            app + MongoDB
```

## Giving a site its look

JSXpress ships with the neutral shadcn/ui theme and no styling of its own. To apply a visual identity:

1. **Colors and radius**: edit the variables under `:root` (light) and `.dark` in `src/styles/index.css`. Every
   component reads them, so nothing else changes. [ui.shadcn.com/themes](https://ui.shadcn.com/themes) generates them.
2. **Fonts**: add the font files to `public/` and set `--font-sans` in the `@theme inline` block of the same file.
3. **Components**: `pnpm dlx shadcn add <component>`, then restyle the copy in `src/components/ui/`.
4. **Name**: `site.name` in `src/locales/*.json` and `<title>` in `index.html`.

Pages use only these tokens (`bg-background`, `text-muted-foreground`…), never raw colors, which keeps step 1 enough.

## License

MIT
