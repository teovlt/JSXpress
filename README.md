# JSXpress

A fullstack starter for showcase websites: a React front-end and an Express + MongoDB API that ship as **one Docker
stack**. It has no visual identity on purpose, so each real site gets its own.

## Stack

| | |
| --- | --- |
| Front-end | Vite 8, React 19, React Router 8, TypeScript 7, Tailwind CSS 4, shadcn/ui, i18next (fr / en), light / dark theme |
| API | Node 26, Express 5, Mongoose 9, zod 4. Node runs the TypeScript sources directly: no API build step |
| Accounts | Better Auth: email + password sessions, admin plugin, rate-limited sign-in. No public sign-up |
| Database | MongoDB 8, in the same compose stack |
| Tooling | pnpm 12 workspace, Biome (lint + format), Vitest + supertest |

## Getting started

Requirements: Node 24 or later (26 LTS recommended), pnpm 12 (`npm install -g pnpm@12`), Docker.

```bash
git clone https://github.com/teovlt/jsxpress.git my-site
cd my-site
pnpm install
pnpm db     # MongoDB in Docker, on localhost:27017
pnpm --filter server create-admin   # your first back-office account
pnpm dev    # front-end on http://localhost:5173, API on http://localhost:3000
```

The back office is at <http://localhost:5173/admin>.

In development Vite serves the front-end and forwards `/api` to the API. In production the API serves the built
front-end itself, on one port.

## Deploying to a VPS

### With Dokploy

1. **Create → Docker Compose**, point it at the repository, compose path `./compose.yaml`.
2. In **Advanced**, turn on **Isolated Deployment**: the stack gets its own network, which Traefik joins.
3. **Environment**: paste [`.env.example`](.env.example) and fill in `SITE_URL` (the domain, with `https://`),
   `AUTH_SECRET` (`openssl rand -hex 32`) and the first admin's `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
4. **Domains**: add the domain on service `app`, port `3000`, HTTPS on.
5. **Deploy**. The app waits for MongoDB to be healthy, creates the first admin, then reports healthy itself.
6. Sign in at `https://<domain>/admin`, change the password, then delete `ADMIN_PASSWORD` from the environment.

### Without Dokploy

```bash
cp .env.example .env   # then fill in SITE_URL, AUTH_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD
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

## Back office and accounts

The sites built from JSXpress are showcase sites: visitors never have an account. Accounts exist only to reach
the back office at `/admin`, and **every account is an admin**.

- **No public sign-up.** Better Auth's sign-up endpoint is turned off on the server, not just hidden.
- **First admin**: created at startup from `ADMIN_EMAIL` / `ADMIN_PASSWORD`, only while the database has no user
  at all. Once anyone exists it never runs again, so leaving the variables set is harmless, but the password
  should not stay in the environment.
- **Sharing access**: an admin adds another one from `/admin` (name, email, password) and sends them the password;
  they change it from the same page. Admins can remove each other's accounts, not their own.
- **From the terminal**: creates an admin, or sets a new password when the email already exists (the way back in
  after a lost password; it also signs that account out everywhere):

  ```bash
  docker compose exec app node src/scripts/create-admin.ts   # production
  pnpm --filter server create-admin                          # development
  ```

- Sign-in only accepts requests from `SITE_URL` and is rate limited per visitor IP (hence `TRUST_PROXY`).
  Passwords need 12 characters or more.
- `/login` and `/admin` are sent with `X-Robots-Tag: noindex` and their code is only downloaded when opened.

## Pages and 404

The site's URLs are listed once, in [`shared/routes.ts`](shared/routes.ts), which both the React router and the
server read. The server answers any other URL with a **real 404 status** (the React app still shows its "page not
found" screen), so search engines never index a made-up URL. To add a page: add its path there, then its element
in `src/router/routes.tsx`. A path with `:param` matches one segment, a trailing `/*` a whole section.

## Environment variables

In development every variable is optional. In production (the Docker image), `SITE_URL` and `AUTH_SECRET` are
required: the app refuses to start without them and says which one is missing.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `http://localhost:5173` in development | Public URL of the site. Sign-in requests from any other origin are refused |
| `AUTH_SECRET` | a development-only value | Signs the session cookies. One per site: `openssl rand -hex 32` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | none, none, `Admin` | First admin, created while the database has no user |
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
| `pnpm test` | API tests (the first run downloads a MongoDB binary for the in-memory test database) |
| `pnpm --filter server create-admin` | Create an admin, or reset an admin's password |
| `pnpm lint` / `pnpm format` | Biome check / fix |

## Project structure

```
src/                    front-end
 ├─ components/ui/      shadcn components (pnpm dlx shadcn add <name>)
 ├─ components/customs/ navbar, footer, theme and language switchers
 ├─ locales/            fr.json, en.json
 ├─ lib/auth-client.ts  Better Auth client
 ├─ pages/              one folder per page (Admin/ is the back office)
 ├─ router/routes.tsx   the element of each page
 └─ styles/index.css    every color, radius and font of the site
shared/routes.ts        the site's URLs, read by the router and the server
server/
 ├─ src/app.ts          Express app (API + built site)
 ├─ src/auth/           Better Auth setup and the first-admin seed
 ├─ src/scripts/        create-admin.ts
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
