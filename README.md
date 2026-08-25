# DevGraph AI — Frontend

> **One question, answered from a graph:**
> _Given the skills you already have and the role you want — what should you learn next, and in what order?_

A React + Vite frontend for DevGraph AI. The data lives in a graph database, so relationships
_are_ the product: a role **requires** skills, skills are **prerequisites of** other skills,
skills **use** technologies, resources **teach** skills. This UI makes those edges visible
instead of flattening them into checklists.

The API contract is [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md) — every request and
response in it was captured from the live backend and is treated as authoritative.

---

## Table of contents

- [Quick start](#quick-start)
- [How requests reach the backend](#how-requests-actually-reach-the-backend)
- [Running behind a dev tunnel](#running-behind-a-dev-tunnel-or-public-url)
- [Deploying](#deploying)
- [CORS, and why the proxy exists](#-cors-and-why-the-proxy-exists)
- [What the data looks like](#what-the-data-looks-like)
- [The user journey](#the-user-journey)
- [Features, screen by screen](#features-screen-by-screen)
- [How the code is arranged](#how-the-code-is-arranged)
- [Five API details this app is built around](#five-api-details-this-app-is-built-around)
- [Tests](#tests)
- [Scripts](#scripts)
- [Security note on token storage](#security-note-on-token-storage)

---

## Quick start

```bash
npm install
cp .env.example .env      # already points at the deployed backend
npm run dev               # -> http://localhost:5173
```

That is the whole setup — **no local backend needed.** The app talks to the deployed API:

```
http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080
```

Confirm it is healthy before blaming the frontend for anything:

```bash
curl http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080/api/health/db
# {"status":"UP","graphDatabase":"REACHABLE","aiAssistant":"CONFIGURED"}
```

> If `graphDatabase` is not `REACHABLE`, fix that before debugging anything here. The symptoms
> look like frontend bugs and are not. The app shows a red **"Graph DB unreachable"** badge in
> the header when this happens, so you find out immediately.

### How requests actually reach the backend

In development the browser never calls the backend directly. It calls `/api/...` on the dev
server, which forwards to EC2:

```
browser ──► http://localhost:5173/api/...  ──► vite dev proxy ──► EC2 backend :8080
             (same origin, no CORS)                               (server-to-server)
```

This is driven by two variables:

| Variable                | Meaning                                                                                                                                                                |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `VITE_API_BASE_URL`     | **Empty** = same-origin `/api/...` through the dev proxy (the dev default). A full URL = the browser calls that host directly, which is what a production build needs. |
| `VITE_API_PROXY_TARGET` | Where the dev proxy forwards to. Defaults to the EC2 host.                                                                                                             |

To develop against a backend on your own machine, change the **target** and restart the dev
server — Vite reads `.env` only at boot:

```bash
# .env
VITE_API_PROXY_TARGET=http://localhost:8080
```

### Running behind a dev tunnel or public URL

Sharing your dev server through a VS Code dev tunnel, ngrok, or similar **works out of the box**
with the default config — but only because of the proxy. Two things break a direct call, and
both are worth understanding before you change anything:

```
  ✗  https://your-tunnel.devtunnels.ms  ──►  http://ec2-…:8080
     ① mixed content: an HTTPS page may not call a plain-HTTP API. The browser
        blocks it before it is sent, so there is nothing in any server log.
     ② CORS: the tunnel origin is not in the backend's FRONTEND_URL allow-list,
        so the preflight comes back 403.

  ✓  https://your-tunnel.devtunnels.ms/api/…  ──►  vite dev server  ──►  http://ec2-…:8080
     the browser only ever speaks HTTPS to the tunnel; the HTTP hop happens
     server-side, where neither rule applies.
```

So: **keep `VITE_API_BASE_URL` empty when using a tunnel.** If you set it to the full EC2 URL,
you will see _"Cannot reach the DevGraph API"_ on every request, because the browser is refusing
to make the call at all.

`vite.config.js` also allow-lists `.devtunnels.ms` and `.ngrok-free.app` hosts, since Vite
otherwise rejects forwarded requests with _"Blocked request. This host is not allowed."_

> **A tunnel only lives as long as your machine does.** It is a public doorway to a process on
> your laptop — close the lid and there is nothing behind the door. For a URL that survives a
> shutdown, deploy it (below).

---

## Deploying

The deployed site uses the **same proxy trick as the dev server**, so nothing about the backend
has to change:

```
browser ──HTTPS──► your-app.vercel.app
                     │
                     ├─ /            the static build
                     └─ /api/*  ──HTTP──►  ec2-…:8080
                        (rewritten server-side: no CORS, no mixed content)
```

Everything needed is committed:

| File                                 | Role                                                                                                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [api/[...path].js](api/[...path].js) | Serverless proxy for `/api/*`. Forwards to the backend and **normalises the `Origin` header** — see below for why a plain rewrite is not enough.               |
| [vercel.json](vercel.json)           | SPA fallback so deep links like `/skills/skill-java` resolve to `index.html`. It deliberately excludes `/api/`, so an API path can never fall through to HTML. |
| [.env.production](.env.production)   | Sets `VITE_API_BASE_URL` to **empty** for `npm run build`, which is what makes the app issue same-origin `/api/...` calls.                                     |

### Why a plain rewrite is not enough

> **Browsers attach an `Origin` header to every request that is not a GET or HEAD — including
> same-origin POSTs.**

A `rewrites` entry forwards that header untouched, so the backend sees the deployment's origin
instead of one on its `FRONTEND_URL` allow-list and answers `403 Invalid CORS request`. The
failure is deceptive: reads keep working, only writes break.

```
GET  /api/skills    no Origin sent      ──►  200  ✅
POST /api/auth/…    Origin: https://…   ──►  403  ❌  "Invalid CORS request"
```

The proxy function presents an origin the backend accepts. That is legitimate here: CORS is a
browser policy for cross-origin calls, and this hop is server-to-server. The browser's own
protection is untouched — it only ever talks to this deployment — and real authorisation is the
JWT, forwarded unchanged. The Vite dev proxy does the same thing via `configure`, which is what
makes dev tunnels work.

Two environment variables can override it if the backend moves:

| Variable           | Default                 |
| ------------------ | ----------------------- |
| `API_PROXY_TARGET` | the EC2 backend         |
| `API_PROXY_ORIGIN` | `http://localhost:5173` |

**The cleaner fix, if you control the backend:** add the deployed origin to `FRONTEND_URL` and
restart it. Then the header needs no rewriting and this function can be replaced by a plain
`rewrites` entry. It is not the default here only because preview deployments get a new URL
each time, and none of them would be on the list.

### Deploy to Vercel

```bash
npm i -g vercel
vercel            # first run: link the project, accept the detected Vite settings
vercel --prod     # ship it
```

Or connect `iRahul-1/DevGraph-FE` at [vercel.com/new](https://vercel.com/new) and every push to
`main` deploys itself. Leave the build settings on the detected defaults — `vercel.json` supplies
the rest. **Do not set `VITE_API_BASE_URL` in the Vercel dashboard**; an env var there overrides
`.env.production` and would re-break the HTTPS page by pointing it straight at the HTTP backend.

### Check the build locally first

`npm run preview` serves the real production build with the same `/api` proxy in front, so it
behaves exactly like the deployed site:

```bash
npm run build
npm run preview                              # http://localhost:4173
curl http://localhost:4173/api/health/db     # proxied through to EC2
```

### If you later move off the proxy

Hosting the frontend somewhere that cannot proxy means the browser calls the backend directly.
That needs two things, neither of which is true today:

1. The backend served over **HTTPS** (a domain plus Let's Encrypt, or an ALB with an ACM cert) —
   otherwise an HTTPS page cannot call it at all.
2. Your deployed origin added to the backend's **`FRONTEND_URL`** allow-list.

Then set `VITE_API_BASE_URL` to that HTTPS backend URL and drop the rewrite.

---

## ⚠️ CORS, and why the proxy exists

The deployed backend's CORS allow-list is **exact** — no wildcard, credentials enabled — and
`http://localhost:5173` is the only origin it permits. Verified against the live host:

```bash
curl -X OPTIONS http://ec2-54-252-221-1.ap-southeast-2.compute.amazonaws.com:8080/api/users/me \
  -H "Origin: http://localhost:5173" \
  -H "Access-Control-Request-Method: GET" \
  -H "Access-Control-Request-Headers: authorization,content-type" -D -
# Access-Control-Allow-Origin:  http://localhost:5173
# Access-Control-Allow-Methods: GET,POST,PUT,DELETE,OPTIONS
# Access-Control-Allow-Headers: authorization, content-type

# ...and anything else is rejected outright:
curl -X OPTIONS …/api/auth/register -H "Origin: https://gl223lsz-5173.inc1.devtunnels.ms" …
# HTTP/1.1 403
```

**Routing through the dev proxy removes that constraint entirely**, because the browser only
ever makes same-origin requests and the backend only ever sees a server-to-server call. That is
why a dev tunnel works without touching the backend at all.

`strictPort: true` is still set, so a port clash fails loudly rather than silently moving to 5174. That matters in the one case where the proxy is bypassed:

| How you run it                                           | Port matters? | Why                                                      |
| -------------------------------------------------------- | ------------- | -------------------------------------------------------- |
| `VITE_API_BASE_URL=` empty (default) — through the proxy | No            | Same-origin requests; CORS never consulted               |
| `VITE_API_BASE_URL=http://ec2-…:8080` — direct           | **Yes**       | Browser sends `Origin`; only `localhost:5173` is allowed |

To serve this app from some other origin **without** the proxy, that origin must be added to the
backend's `FRONTEND_URL` and the backend restarted:

```yaml
# config/application-local.yml
frontend:
  url: http://localhost:5173,https://your-deployed-frontend # wildcards are not supported
```

**Backend environment this app depends on:**

| Variable                  | Why it matters here                                                                  |
| ------------------------- | ------------------------------------------------------------------------------------ |
| `FRONTEND_URL`            | CORS allow-list. Must contain this app's exact origin.                               |
| Neo4j connection settings | Everything. `/api/health/db` reports `graphDatabase: REACHABLE` when correct.        |
| AI provider key           | Optional. Without it `/api/ai/advice` still returns 200 with a graph-derived answer. |

---

## What the data looks like

Every screen in this app is a different lens on the same five node types and five edge types.

```mermaid
graph LR
    U["👤 User<br/><i>you</i>"] -->|HAS_SKILL| S1["🟢 Java"]
    U -->|TARGETS| R["🔵 Java Backend Developer"]
    R -->|REQUIRES| S1
    R -->|REQUIRES| S2["🟢 Spring Boot"]
    R -->|REQUIRES| S3["🟢 REST APIs"]
    S1 -->|PREREQUISITE_OF| S2
    S2 -->|PREREQUISITE_OF| S3
    S2 -->|USES| T["🟠 Spring Boot<br/><i>technology</i>"]

    classDef user fill:#a855f7,stroke:#7e22ce,color:#fff
    classDef role fill:#3369ff,stroke:#1c48f5,color:#fff
    classDef skill fill:#22c55e,stroke:#15803d,color:#fff
    classDef tech fill:#f59e0b,stroke:#b45309,color:#fff
    class U user
    class R role
    class S1,S2,S3 skill
    class T tech
```

**Directions are semantic, so the UI always draws arrows:**

| Edge              | Reads as                | Colour in the graph view |
| ----------------- | ----------------------- | ------------------------ |
| `HAS_SKILL`       | you → a skill you have  | 🟢 green, solid          |
| `TARGETS`         | you → the role you want | 🟣 purple, solid         |
| `REQUIRES`        | role → a skill it needs | 🔵 blue, dashed          |
| `PREREQUISITE_OF` | skill → what it unlocks | 🟠 orange, solid         |
| `USES`            | skill → a technology    | ⚪ slate, dotted         |

`PREREQUISITE_OF` points **in learning order** — that single fact is what makes the dashboard's
ordered stepper meaningful.

---

## The user journey

```mermaid
flowchart TD
    A([Land on /login]) --> B{Have an account?}
    B -->|No| C["/register<br/>name · email · password"]
    B -->|Yes| D["/login"]
    C -->|"201, no token<br/>→ auto-login"| E{Target role set?}
    D --> E
    E -->|No| F["/onboarding<br/>1. pick a role<br/>2. tick current skills"]
    E -->|Yes| G(["/dashboard"])
    F --> G
    G --> H["/skills<br/>browse & traverse"]
    G --> I["/graph<br/>explore visually"]
    G --> J["/learning-path<br/>plan A → B"]
    G --> K["AI panel<br/>ask why"]

    style G fill:#1c48f5,stroke:#8eb7ff,color:#fff
    style F fill:#182fb6,stroke:#8eb7ff,color:#fff
```

A brand-new account has `targetRole: null` and zero skills. **That empty state is what a first
user actually sees**, so it was built first, not last — every screen has a designed version of
"you have nothing yet" that points at the next useful action.

---

## Features, screen by screen

### 1 · Sign up and sign in — `/register`, `/login`

```
┌─────────────────────────────┬──────────────────────────────────┐
│  ◆ DevGraph AI              │                                  │
│                             │   What should I learn next,      │
│  Create your account        │   and in what order?             │
│                             │                                  │
│  Name    [ Ada Lovelace   ] │   ① Pick a role, mark what       │
│  Email   [ you@example.com] │      you already know            │
│          ⚠ Email already    │   ② Get an ordered path,         │
│            registered.      │      prerequisites first         │
│  Password[ ●●●●●●●●●●     ] │   ③ Explore the graph and        │
│          8 to 128 chars     │      ask the AI why              │
│                             │                                  │
│  [     Create account     ] │                                  │
└─────────────────────────────┴──────────────────────────────────┘
```

- **Register auto-logs you in.** `POST /api/auth/register` returns `201` with a message and
  **no token**, so `signUp()` chains the login call itself — the user never sees two steps.
- **Validation mirrors the backend** (name 2–100, valid email, password 8–128) so obvious
  mistakes never cost a round trip. A `400` still wins: its `details` map is applied
  field-by-field on top.
- **`409` lands on the email field** as _"Email already registered."_
- **A `401` on login says one neutral thing** — _"Invalid email or password."_ The backend
  deliberately returns an identical message for a wrong password and an unknown email, and the
  UI never leaks which half was wrong. There is a test asserting the message contains no hint.
- You are returned to **whatever route you originally asked for** after signing in.

### 2 · Onboarding — `/onboarding`

Two steps, shown only while `targetRole` is `null`. Anyone who already has one is redirected
straight to the dashboard.

```
 Step 1 of 2                              Step 2 of 2
 Which role are you working toward?       What do you already know?

 ┌────────────────┐ ┌────────────────┐    [ 🔍 search skills…  ]  4 selected
 │ Java Backend   │ │ Full Stack     │
 │ Developer      │ │ Developer      │    LANGUAGE
 │ Backend dev…   │ │ End-to-end…    │    (Java) (Python) (TypeScript)
 │ 9 required     │ │ 11 required    │    DATA
 └────────────────┘ └────────────────┘    (SQL) (Apache Spark)
 ┌────────────────┐ ┌────────────────┐    FRAMEWORK
 │ Data Engineer  │ │ DevOps Eng.    │    (Spring Boot) (React)
 └────────────────┘ └────────────────┘
                          [Continue]      [Skip for now] [Go to dashboard]
```

- Role cards show the **live required-skill count**, fetched per card so the list never blocks.
- The skill picker is **searchable and grouped by category**, matching name, category _and_
  description.
- Skills you already have are **pre-ticked**, so re-entering the flow is never destructive.
- Adding a skill is idempotent server-side, so selections are fired without checking state first.

### 3 · Dashboard — `/dashboard` ⭐ the main screen

```
 Target role
 Java Backend Developer                    [Role details] [Change role]
 Backend developer specializing in Java and Spring…

 ┌──────────────────────────────────────────┐  ┌────────────────────────┐
 │    ╭─────╮   Progress to this role       │  │ ✦ Ask the assistant    │
 │   ╱  29%  ╲  2 of 9 required skills      │  │ Grounded in your graph │
 │   ╲ 2 / 9 ╱  covered. 7 to go, starting  │  │                        │
 │    ╰─────╯   with Git.                   │  │ (What should I learn   │
 │              [See it in the graph]       │  │  next?) (What am I     │
 └──────────────────────────────────────────┘  │  missing?) (Java →     │
                                                │  Microservices?)      │
 Your next steps                                │                        │
 Ordered by the graph: prerequisites first      │ [ your question…     ] │
 ┌──────────────────────────────────────────┐  │              0/1000    │
 │ ①  Git                    ← Start here   │  │              [  Ask  ] │
 │ ②  PostgreSQL                            │  │ ─────────────────────  │
 │ ③  Spring Boot                           │  │ **To work toward your  │
 │ ④  REST APIs                             │  │ target role…**         │
 │ ⑤  Microservices                         │  │ Recommended next       │
 │ ⑥  Docker                                │  │ (PostgreSQL) (Spring…) │
 │ ⑦  Kafka                                 │  │ Why                    │
 └──────────────────────────────────────────┘  │ • PostgreSQL builds on │
                                                │   SQL, which you have  │
 Skills you have           [Add skills]         └────────────────────────┘
 (Java ×) (SQL ×)
```

- **The stepper order is sacred.** `missingSkills` arrives topologically sorted by the backend —
  prerequisites first — and is rendered in exactly that order. A test asserts the rendered DOM
  order matches the payload and is _not_ alphabetical, so a well-meaning `.sort()` cannot creep
  in later.
- **Progress ring** = `currentSkills` ÷ `(currentSkills + missingSkills)`, i.e. how much of this
  specific role you already cover.
- **Every gap name is clickable** where it resolves to a real skill; names that do not resolve
  degrade to a plain chip rather than a broken link.
- **Skill chips remove optimistically** and roll back if the server disagrees.
- **No target role?** The whole screen becomes a purposeful empty state pointing at role
  selection, with your existing skills still shown so nothing feels lost.

### 4 · The AI assistant panel

Docked in the dashboard sidebar, and reusable anywhere.

```
 ✦ Ask the assistant
 (What should I learn next?) (What skills am I missing?)
 (Give me a learning path from Java to Microservices.)
```

- Sends **only** `{ question }` — the backend derives you from the JWT.
- **`answer` is Markdown**, rendered with `react-markdown` + `rehype-sanitize`. Plain text would
  look broken; unsanitised HTML would be a hole.
- **`recommendedSkills` become clickable chips**, `reasoning` becomes a bulleted "Why".
- Responses take **2–10s**: a skeleton runs, the submit button disables, and presets grey out.
- **A `503 AI_UNAVAILABLE` is contained.** The panel shows its own retry button and says so —
  every other part of the page keeps working.

### 5 · Skill catalogue — `/skills` and `/skills/:skillId`

```
 Skills                          [🔍 search]  (All)(Language)(Data)(Framework)…

 LANGUAGE  3
 ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
 │ Java  ✓ have │ │ Python       │ │ TypeScript   │
 │ JVM language │ │ …            │ │ …            │
 │ Prereqs →    │ │ Prereqs →    │ │ Prereqs →    │
 │    [Remove]  │ │ [I know this]│ │ [I know this]│
 └──────────────┘ └──────────────┘ └──────────────┘
```

The detail page is where traversal happens — **that traversal is the product**:

```
 Skills / Spring Boot
 Spring Boot  (Framework)  (In your skills)      [Path to here] [I know this]

 ┌─────────────────────────┐  ┌─────────────────────────┐
 │ Learn before            │  │ Opens up                │
 │ prerequisites, first    │  │ available after this     │
 │  → Java          ›      │  │  → REST APIs      ›      │
 └─────────────────────────┘  └─────────────────────────┘

 ┌───────────────────────────────────────┐  ┌──────────────────┐
 │ Resources                             │  │ Technologies     │
 │ 📄 Spring Boot Docs      [DOCS]   ↗   │  │ Java             │
 │ 📖 Building a REST API   [GUIDE]  ↗   │  │ Spring Boot      │
 └───────────────────────────────────────┘  └──────────────────┘
```

- **Prerequisites and unlocks are links**, so you can walk the graph skill by skill.
- **Resources carry a per-type icon** — `DOCUMENTATION | GUIDE | TUTORIAL | ARTICLE | BOOK` —
  and open in a new tab with `rel="noopener noreferrer"`.
- A bad id in the URL renders **"No such skill"**, not a crash.

### 6 · Roles — `/roles`, `/roles/:roleId`, `/roles/:roleId/skill-tree`

- Cards show description, **required-skill count**, and how many companies are hiring.
- Detail lists required skills **grouped by category** — which is honest, because
  `requiredSkills` is sorted by category then name, _not_ learning order. Skills you already
  have are ticked green.
- **"Set as my target role"** from anywhere; the dashboard and gap refresh automatically.
- **Skill tree** opens the same graph explorer rooted at the role — explore a career path
  _before_ committing to it.

### 7 · Graph explorer — `/graph`

```
 Your graph                          38 nodes and 61 relationships around you

 NODES         (You)(Job role)(Skill)(Technology)      ← click to filter
 RELATIONSHIPS (has skill)(targets)(requires)(prerequisite of)(uses)

 ┌──────────────────────────────────────────┐  ┌──────────────────────┐
 │              🟠                          │  │ SKILL                │
 │          ╱   │                           │  │ Spring Boot (Framew) │
 │      🟢──────🟢───────🟢                 │  │ Opinionated Spring…  │
 │     ╱        │         ╲                 │  │ Learn before         │
 │  👤──────────🔵──────────🟢              │  │ (Java)               │
 │     ╲                   ╱                │  │ Opens up             │
 │      🟢────────────────🟢                │  │ (REST APIs)          │
 │                                          │  │ Open full skill page │
 │                        [Fit to view]     │  └──────────────────────┘
 └──────────────────────────────────────────┘
```

- **Force-directed and interactive**: drag nodes, scroll to zoom, click to focus.
- **Colour by node type**, **style + arrow by edge type**, with a legend that doubles as a
  **filter** — toggle any node or relationship kind off and the layout re-settles.
- **Hover highlights a node's immediate neighbourhood** and dims the rest, which is what makes a
  dense graph readable.
- **Clicking a Skill node opens its detail panel** in place, with prerequisites and unlocks still
  clickable.
- Labels appear as you zoom in; the User and JobRole nodes stay labelled at every zoom level.
- Below 768px a note suggests a desktop screen, but the view still works.

> The backend guarantees unique node ids, de-duplicated edges, no dangling endpoints, and a
> bounded payload (depth 4, 100 paths) — so there is no defensive filtering here, only a
> defensive **copy**, because the force-graph library mutates the objects it is handed and the
> query cache must not be one of them.

### 8 · Learning path — `/learning-path`

```
 From [ Java ▾ ]   [Swap]   To [ Microservices ▾ ]

 (3 hops)  4 skills including both ends.

 ┌──────────┐   ┌──────────────┐   ┌──────────────┐   ┌────────────────┐
 │ Step 1   │ → │ Step 2       │ → │ Step 3       │ → │ Step 4         │
 │ Java     │   │ Spring Boot  │   │ REST APIs    │   │ Microservices  │
 │ Language │   │ Framework    │   │ Architecture │   │ Architecture   │
 └──────────┘   └──────────────┘   └──────────────┘   └────────────────┘
```

- Endpoints live in the **URL**, so a path is linkable — the skill detail page deep-links here
  with `?to=<skillId>`.
- **`{"length": 0, "steps": []}` is a success, not an error.** It means "not connected within
  five hops" and renders as an informative **"No known path"** empty state. Try
  `React → Kafka` to see it.
- A `404` (dead id) reads as guidance, not a failure. Picking the same skill twice is prevented
  in the UI, since the backend answers that with a `400`.

---

## How the code is arranged

```
src/
├── api/            one module per resource + the single fetch client
│   ├── client.js       ← the ONLY place fetch is called
│   └── shapes.js       ← JSDoc @typedef for every DTO + normalisers
├── hooks/          TanStack Query hooks wrapping the api modules
├── components/     presentational and reusable (ui, GraphExplorer, SkillChip…)
├── features/       one folder per screen
├── routes/         ProtectedRoute / PublicOnlyRoute
└── lib/            auth storage, error mapping, name→id resolution, query keys
```

**How one request flows:**

```mermaid
flowchart LR
    C["Component"] --> H["useSkillGap()<br/><i>TanStack Query</i>"]
    H --> M["api/users.js"]
    M --> N["normaliseSkillGap()"]
    M --> F["api/client.js<br/><i>+ Bearer token</i>"]
    F --> B[("Backend<br/>:8080")]
    F -.->|"401"| X["clear token<br/>→ /login"]
    F -.->|"error envelope"| E["throw ApiError<br/>{error, message,<br/>details, status}"]
```

Three rules the code holds to:

1. **One fetch wrapper.** [src/api/client.js](src/api/client.js) attaches the bearer token,
   parses the standard error envelope, and throws an `ApiError` carrying
   `{ error, message, details, status }`.
2. **Components never call fetch.** Always through a TanStack Query hook.
3. **Any 401 clears the token and redirects to `/login`.** There is no refresh endpoint, so a
   retry could only fail again.

### No compiler — so two habits replace it

This is plain JavaScript: no TypeScript, no build-step type checking. Instead:

| Instead of a compiler          | The app does this                                                                                                                                                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Static types on every response | `api/shapes.js` holds a **JSDoc `@typedef` for every DTO**, referenced from each api function's `@returns`. VS Code and WebStorm give autocomplete and inline docs with zero build step.        |
| Compile-time null safety       | **Every api module normalises before returning** — arrays default to `[]`, `targetRole` to `null`. That is what lets a component write `profile.skills.map(...)` with no guard on every access. |

The normalisers are covered by tests against `null`, missing fields, and entirely absent
payloads.

---

## Five API details this app is built around

These are the things that break a naive implementation. Each one has a deliberate answer here:

| #   | The trap                                                                                            | What this app does                                                                                                                                                                                             |
| --- | --------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1️⃣  | `skill-gap` and `recommendedSkills` return skill **names**, not ids — you cannot link them directly | `GET /api/skills` is fetched **once** with an infinite `staleTime` and turned into a `Map<name, Skill>` by [src/lib/skillIndex.js](src/lib/skillIndex.js). Unresolvable names degrade to a non-clickable chip. |
| 2️⃣  | **Register does not log you in** — `201` with a message and no token                                | `signUp()` chains `POST /api/auth/login` itself, so the user sees one action.                                                                                                                                  |
| 3️⃣  | **`targetRole` is `null`** until picked — object-null in `/users/me`, string-null in `/skill-gap`   | The empty state was built first. Every list has a designed "nothing yet" that points at the next action.                                                                                                       |
| 4️⃣  | `DELETE /users/me/skills/{id}` returns **204 with an empty body** — `response.json()` throws        | The client returns `null` for 204 and never parses it. A test spies on `response.json` to prove it is never called.                                                                                            |
| 5️⃣  | `missingSkills` is **topologically sorted server-side**; re-sorting destroys the meaning            | Rendered as an ordered stepper in arrival order. Two tests lock it in — one on the normaliser, one on the rendered DOM.                                                                                        |

Plus one more worth knowing: **an empty learning path is a success.**
`{"length": 0, "steps": []}` means "not connected within five hops" and renders as an empty
state, never an error toast.

**Every mutation invalidates `['profile']` and `['skill-gap']`** — the gap is derived
server-side from your skills and target role, so it goes stale the moment either changes.

---

## Tests

```bash
npm test          # 46 tests, 5 files
```

| Suite                    | Locks in                                                                                                                                                                 |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `authFlow.test.jsx`      | Register → auto-login chain, token storage, the neutral 401 message, 409 → email field, 400 `details` → per-field errors, client validation short-circuiting the network |
| `skillIndex.test.js`     | Name → id resolution, case/whitespace tolerance, `null` for unknown names, **order preservation**                                                                        |
| `shapes.test.js`         | Normalisers against `null` `targetRole`, missing arrays, absent payloads; skill-gap and path ordering                                                                    |
| `client.test.js`         | Bearer token attachment, error-envelope parsing, 401 → token cleared, **204 without `response.json()`**, unreachable backend → `NetworkError`                            |
| `DashboardPage.test.jsx` | Rendered stepper order **equals** the payload and is **not** alphabetical; resolvable names link, unresolvable ones stay plain; the null-target-role empty state         |

---

## Scripts

| Command              | Does                                       |
| -------------------- | ------------------------------------------ |
| `npm run dev`        | Dev server on **5173** (strict)            |
| `npm run build`      | Production build into `dist/`              |
| `npm run preview`    | Serve the built output                     |
| `npm test`           | Vitest, single run                         |
| `npm run test:watch` | Vitest in watch mode                       |
| `npm run lint`       | ESLint (react, react-hooks, react-refresh) |
| `npm run format`     | Prettier, write                            |

**Bundle:** the force-graph renderer is ~2/3 of the weight and only two routes need it, so
`/graph` and `/roles/:id/skill-tree` are lazy-loaded behind a skeleton.

```
index.js            393 kB │ gzip: 122 kB   ← every other screen
NodeDetailPanel.js  195 kB │ gzip:  65 kB   ← loaded only when you open a graph
```

**Accessibility and UX baseline:** labelled inputs with `aria-describedby` errors, visible focus
rings everywhere, `Escape` closes modals with focus returned to the opener, loading **skeletons**
rather than bare spinners, a designed empty state on every list, and layouts responsive down to
768px.

---

## Security note on token storage

The JWT is kept **in memory and mirrored to `localStorage`**. That is readable by any XSS on the
page. In production the right answer is an `httpOnly` cookie set by the backend; `localStorage`
is used here because this backend returns the token in the login response body.

Expiry is checked client-side from the `exp` claim **only** to avoid a pointless round trip with
a token already known to be dead — authorisation is always the server's decision, never this
app's.
