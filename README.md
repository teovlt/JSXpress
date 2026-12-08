# JSXpress

A fullstack starter for showcase websites: a React front-end and an Express + MongoDB API that ship as **one Docker
stack**. It has no visual identity on purpose, so each real site gets its own.

## Stack

| | |
| --- | --- |
| Front-end | Vite 8, React 19, React Router 8, TypeScript 7, Tailwind CSS 4, shadcn/ui, i18next (fr / en), light / dark theme |
| API | Node 26, Express 5, Mongoose 9, zod 4. Node runs the TypeScript sources directly: no API build step |
| Accounts | Better Auth: email + password sessions, admin plugin, rate-limited sign-in. No public sign-up |
| Emails | Resend (contact form, backup copies). Without a key, emails are printed in the logs |
| Backups | Encrypted (AES-256-GCM) MongoDB dumps on a schedule (croner), downloadable from the back office |
| Database | MongoDB 8, in the same compose stack |
| Tooling | pnpm 12 workspace, Biome (lint + format), Vitest (Testing Library on the front-end, supertest and an in-memory MongoDB on the API), GitHub Actions |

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
   `AUTH_SECRET` and `BACKUP_ENCRYPTION_KEY` (each `openssl rand -hex 32`, two different values), the first admin's
   `ADMIN_EMAIL` / `ADMIN_PASSWORD`, and the [Resend](#contact-form-and-emails) variables. Save
   `BACKUP_ENCRYPTION_KEY` in your password manager now: see [Backups](#backups).
4. **Domains**: add the domain on service `app`, port `3000`, HTTPS on.
5. **Deploy**. The app waits for MongoDB to be healthy, creates the first admin, then reports healthy itself.
6. Sign in at `https://<domain>/admin`, change the password, then delete `ADMIN_PASSWORD` from the environment.

### Without Dokploy

```bash
cp .env.example .env   # then fill in SITE_URL, AUTH_SECRET, BACKUP_ENCRYPTION_KEY, ADMIN_*, the Resend variables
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

Backups are written to the `backups` volume. `docker compose down` keeps both volumes; `docker compose down -v`
**deletes the database and the backups on the server**.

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

## Contact form and emails

`/contact` is a plain form (name, email, message) that sends the message to `CONTACT_EMAIL` through
[Resend](https://resend.com), with the visitor's address as *Reply-To*: answering the email answers the visitor.
It has a hidden honeypot field against bots and accepts 5 messages per hour per visitor IP.

**Without `RESEND_API_KEY`, nothing is sent**: every email is printed in the app's logs (`docker compose logs app`),
which is enough in development.

### Setting up Resend

1. Create an account on [resend.com](https://resend.com). The free plan is plenty for a showcase site.
2. **Domains → Add Domain**: enter the site's domain, or better a subdomain such as `mail.example.com` so the
   client's own mailbox settings are untouched. Resend shows DNS records: an MX and a TXT record for SPF on
   `send.<domain>`, a TXT record for DKIM on `resend._domainkey.<domain>`. Add them at the domain's registrar
   (OVH, Gandi, Cloudflare…), then click **Verify**. It usually takes a few minutes, up to a few hours.
3. Optional but recommended: a DMARC record, `_dmarc.<domain>` TXT `v=DMARC1; p=none;`.
4. **API Keys → Create API Key**, permission **Sending access**, restricted to that domain. Copy it into
   `RESEND_API_KEY` (it is shown only once).
5. Set `MAIL_FROM` to an address on the verified domain, for example `Gîte du Manoir <contact@mail.example.com>`,
   and `CONTACT_EMAIL` to the client's inbox. Redeploy.

Before the domain is verified you can test with `MAIL_FROM=Test <onboarding@resend.dev>`: Resend then delivers only
to the address of your own Resend account, so set `CONTACT_EMAIL` to it.

If a message does not arrive, the app logs the Resend error, and the Resend dashboard (**Emails**) shows each
send with its status.

To send other emails from the API, use the `mailer` that [`server/src/index.ts`](server/src/index.ts) creates
(`mailer.send({ to, subject, text, html })`).

## Backups

The app backs up the whole database on its own and encrypts each file with `BACKUP_ENCRYPTION_KEY`
(AES-256-GCM): a backup that leaks, by email or from a stolen disk, cannot be read without the key.

- **When**: every night at 3:00, Paris time (`BACKUP_CRON`, `BACKUP_TIMEZONE`; `BACKUP_CRON=off` disables it), and
  whenever an admin clicks **Back up now** in `/admin/backups`.
- **Where**: the `backups` volume, as `<site-name>-<date>.jxbk`. The `BACKUP_RETENTION` most recent ones are kept (14).
- **Off the server**: set `BACKUP_EMAIL` and each backup is also emailed there through Resend (files over 25 MB stay
  on the server only). Admins can also download any backup from `/admin/backups`. A backup that only exists on the
  server does not survive the server.

### The key

```bash
openssl rand -hex 32
```

Generate it once per site and **save it outside the server** (password manager), next to the site's name.
Without it no backup can ever be read, and nobody can recover it. Do not change it: older backups still need the
old one.

### Restoring

The restore script runs in the app container, which already has the key. A file name is looked up in the backup
volume; to restore a downloaded or emailed file, copy it into the container first.

```bash
docker compose cp ./demo-site-2026-12-08T03-00-00Z.jxbk app:/backups/           # only for a file from elsewhere
docker compose exec app node src/scripts/restore-backup.ts <file> --check       # decrypt and list, change nothing
docker compose exec app node src/scripts/restore-backup.ts <file>               # into an empty database
docker compose exec app node src/scripts/restore-backup.ts <file> --replace     # overwrite the current data
docker compose restart app
```

Without `--replace` the script refuses to touch a collection that already holds documents. With it, it asks you to
type the database name before deleting the current documents of the collections in the backup. On a new server:
deploy, then restore, then restart.

## Environment variables

In development every variable is optional. In production (the Docker image), `SITE_URL`, `AUTH_SECRET` and
`BACKUP_ENCRYPTION_KEY` are required: the app refuses to start without them and says which one is missing. An empty
line such as `AUTH_SECRET=` counts as unset.

| Variable | Default | Purpose |
| --- | --- | --- |
| `SITE_URL` | `http://localhost:5173` in development | Public URL of the site. Sign-in requests from any other origin are refused |
| `AUTH_SECRET` | a development-only value | Signs the session cookies. One per site: `openssl rand -hex 32` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `ADMIN_NAME` | none, none, `Admin` | First admin, created while the database has no user |
| `SITE_NAME` | `JSXpress` | Shown in email subjects and backup file names |
| `RESEND_API_KEY` | none | Resend API key. Without it emails are printed in the logs |
| `MAIL_FROM` | `JSXpress <onboarding@resend.dev>` | Sender, on a domain verified in Resend |
| `CONTACT_EMAIL` | none | Receives the contact form's messages |
| `BACKUP_ENCRYPTION_KEY` | none (backups off in development) | 64 hex characters, `openssl rand -hex 32`. Keep a copy off the server |
| `BACKUP_EMAIL` | none | Also email each backup there |
| `BACKUP_CRON`, `BACKUP_TIMEZONE` | `0 3 * * *`, `Europe/Paris` | When the automatic backup runs. `off` disables it |
| `BACKUP_RETENTION` | `14` | Backups kept on the server |
| `BACKUP_DIR` | `/backups` in Docker, `./backups` in development | Where backups are written |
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
| `pnpm test` | Front-end tests, then API tests (the first run downloads a MongoDB binary for the in-memory test database) |
| `pnpm --filter server create-admin` | Create an admin, or reset an admin's password |
| `pnpm --filter server restore-backup <file> [--check \| --replace]` | Restore a backup into the development database |
| `pnpm lint` / `pnpm format` | Biome check / fix |

[GitHub Actions](.github/workflows/ci.yml) runs lint, typecheck, tests and build on every push to `main` and every
pull request, and checks that the Docker image builds.

## Project structure

```
src/                    front-end
 ├─ components/ui/      shadcn components (pnpm dlx shadcn add <name>)
 ├─ components/customs/ navbar, footer, theme and language switchers
 ├─ locales/            fr.json, en.json
 ├─ lib/               Better Auth client, api() fetch helper
 ├─ pages/              one folder per page (Admin/ is the back office), tests next to them
 ├─ router/routes.tsx   the element of each page
 ├─ styles/index.css    every color, radius and font of the site
 └─ test/               test setup and renderPage()
shared/
 ├─ routes.ts           the site's URLs, read by the router and the server
 └─ contact.ts          contact form limits, shared by the form and the API
server/
 ├─ src/app.ts          Express app (API + built site)
 ├─ src/auth/           Better Auth setup and the first-admin seed
 ├─ src/backups/        encryption, export / restore, schedule
 ├─ src/email/          Resend mailer (logs when there is no key)
 ├─ src/routes/         /api/contact, /api/admin
 ├─ src/scripts/        create-admin.ts, restore-backup.ts
 ├─ src/config/env.ts   every environment variable, validated at startup
 └─ tests/
Dockerfile              one image: API + built front-end
compose.yaml            app + MongoDB
.github/workflows/      CI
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
