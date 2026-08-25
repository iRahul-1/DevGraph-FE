# DevGraph AI — Frontend

React + Vite frontend for DevGraph AI. It answers one question: given the skills you already
have and the role you want, what should you learn next, and in what order?

The API contract it is built against is [FRONTEND_INTEGRATION.md](FRONTEND_INTEGRATION.md) —
every request and response there was captured from the running backend and is treated as
authoritative.

## Quick start

```bash
npm install
cp .env.example .env     # VITE_API_BASE_URL=http://localhost:8080
npm run dev              # http://localhost:5173
```

The backend must be running first:

```bash
./mvnw spring-boot:run
curl http://localhost:8080/api/health/db
# {"status":"UP","graphDatabase":"REACHABLE","aiAssistant":"CONFIGURED"}
```

If `graphDatabase` is not `REACHABLE`, fix that before debugging anything here — the symptoms
look like frontend bugs but are not.

## The port is not negotiable

**The dev server must run on `http://localhost:5173`.** The backend's CORS allow-list is
exact — no wildcard — and credentials are enabled. `5173` is what it permits by default.

`vite.config.js` sets `strictPort: true` for this reason: a port clash fails loudly instead of
silently moving to 5174, where every request would fail as an opaque browser CORS error with
no backend log to explain it.

To use another port, change the backend instead and restart it:

```yaml
# config/application-local.yml
frontend:
  url: http://localhost:3000 # comma-separate multiple origins; wildcards are not supported
```

## Backend environment it depends on

| Variable                     | Used for                                                                    |
| ---------------------------- | --------------------------------------------------------------------------- |
| `FRONTEND_URL`               | CORS allow-list. Must contain this app's exact origin.                       |
| Neo4j connection settings    | Everything. `/api/health/db` reports `graphDatabase: REACHABLE` when correct. |
| AI provider key              | Optional. Without it `/api/ai/advice` still returns 200 with a graph-derived answer. |

## Scripts

| Command                | Does                                    |
| ---------------------- | --------------------------------------- |
| `npm run dev`          | Dev server on 5173                      |
| `npm run build`        | Production build into `dist/`           |
| `npm run preview`      | Serve the built output                  |
| `npm test`             | Vitest run, once                        |
| `npm run test:watch`   | Vitest in watch mode                    |
| `npm run lint`         | ESLint                                  |
| `npm run format`       | Prettier, write                         |

## Architecture

```
src/
  api/        fetch client + one module per resource (auth, users, roles, skills, graph, ai)
  api/shapes.js  JSDoc @typedef for every backend DTO, plus the normalisers
  hooks/      TanStack Query hooks wrapping the api modules
  components/ presentational, reusable
  features/   one folder per screen
  routes/     ProtectedRoute / PublicOnlyRoute
  lib/        auth storage, error mapping, skill name to id resolution, query keys
```

Rules the code holds to:

- **One fetch wrapper** ([src/api/client.js](src/api/client.js)). It attaches the bearer token,
  parses the standard error envelope, and throws an `ApiError` carrying
  `{ error, message, details, status }`.
- **Components never call fetch.** Always through a TanStack Query hook.
- **Any 401 clears the token and redirects to `/login`.** There is no refresh endpoint, so a
  retry can only fail again.

### No compiler, so two things stand in for one

This is plain JavaScript — no TypeScript, no build-step type checking. Two habits replace it:

1. **`api/shapes.js` carries a JSDoc `@typedef` for every DTO** in the contract, referenced from
   each api function's `@returns`. VS Code and WebStorm give autocomplete and inline docs from
   these with zero build step.
2. **Every api module normalises before returning.** Arrays default to `[]`, `targetRole`
   defaults to `null`. This is what lets a component write `profile.skills.map(...)` without a
   guard on every access, and it is covered by tests.

## Integration details this code is deliberately built around

These are the five things in the contract that break a naive implementation:

1. **`skill-gap` and `recommendedSkills` return skill _names_, not ids.** `GET /api/skills` is
   fetched once with an infinite `staleTime` and turned into a `Map<name, Skill>` by
   [src/lib/skillIndex.js](src/lib/skillIndex.js). A name that does not resolve degrades to a
   non-clickable chip rather than a broken link.
2. **Register does not log you in.** `POST /api/auth/register` returns 201 with no token, so
   `signUp()` chains the login call itself.
3. **`targetRole` is `null` until the user picks one.** That empty state is what a brand-new
   account sees first, so the dashboard is built around it rather than treating it as an error.
4. **`DELETE /api/users/me/skills/{id}` returns 204 with an empty body.** The client returns
   `null` for 204 and never calls `response.json()` on it.
5. **`missingSkills` is topologically sorted server-side** — prerequisites first. It is rendered
   as an ordered stepper in exactly the order it arrives. A test asserts the rendered DOM order
   matches the payload and is _not_ alphabetical, so a well-meaning sort cannot creep in later.

One more worth knowing: `GET /api/skills/learning-path` returning `{"length": 0, "steps": []}`
is a **successful** "not connected within five hops", not an error. It renders an informative
empty state.

## Screens

| Route                        | What it does                                                              |
| ---------------------------- | ------------------------------------------------------------------------- |
| `/register`, `/login`        | Client validation mirroring the backend; 409 maps onto the email field; a 401 shows one neutral message and never reveals which field was wrong |
| `/onboarding`                | Pick a target role, then tick current skills from a searchable, category-grouped list |
| `/dashboard`                 | Progress ring, ordered next steps, removable skill chips, AI panel        |
| `/skills`, `/skills/:id`     | Catalogue with search and category filters; detail shows prerequisites, unlocks, technologies and resources, all traversable |
| `/roles`, `/roles/:id`       | Role list and detail with required skills, hiring companies, and a link to the skill tree |
| `/graph`                     | Force-directed view of `GET /api/graph/me`, colour-coded by node type, arrows per relationship type, legend and filters |
| `/roles/:id/skill-tree`      | The same explorer rooted at a role — explore a path before committing to it |
| `/learning-path`             | Two skill pickers and the resulting chain as a stepper with hop count      |

The graph routes are lazy-loaded: the force-graph renderer is most of the bundle weight and
only those two screens need it.

## Tests

```bash
npm test
```

Covers the auth flow (including the register-then-login chain and the neutral 401 message), the
name-to-id resolver, skill-gap order preservation in both the normaliser and the rendered DOM,
the normalisers against null and missing fields, and the fetch client's token handling, 401
behaviour, and 204 empty-body case.

## A note on token storage

The JWT is kept in memory and mirrored to `localStorage`. That is readable by any XSS on the
page. In production the right answer is an `httpOnly` cookie set by the backend; `localStorage`
is used here because this backend returns the token in the login response body. Expiry is
checked client-side from the `exp` claim only to avoid a pointless round trip — authorisation
is always the server's decision.
