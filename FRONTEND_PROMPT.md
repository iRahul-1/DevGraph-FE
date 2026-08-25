# Frontend build prompt

Paste the block below into an AI coding agent (Claude Code, Cursor, v0, …) or hand it to a
developer. It assumes `FRONTEND_INTEGRATION.md` sits next to it — that file is the exact
API contract, captured from the running backend.

If your tool cannot read local files, paste `FRONTEND_INTEGRATION.md` in first, then this.

---

## The prompt

````text
You are a senior frontend engineer. Build the frontend for DevGraph AI, an AI-assisted
developer career and learning-path application. The backend already exists, is running at
http://localhost:8080, and its exact API contract is in FRONTEND_INTEGRATION.md — read that
file first and treat it as authoritative. Do not guess at endpoint shapes; every request and
response in it was captured from the live API.

PROJECT CONTEXT
DevGraph AI answers one question: given the skills a developer already has and the role they
want, what should they learn next and in what order? The data lives in a graph database, so
relationships are the point — a role requires skills, skills are prerequisites of other
skills, skills use technologies, resources teach skills. The UI should make those
relationships visible rather than hiding them behind flat lists.

TECH STACK — use exactly this
- React 18 + plain JavaScript (ES2022 modules) + Vite
- React Router for routing
- TanStack Query (React Query) for all server state
- Tailwind CSS for styling
- react-force-graph-2d (or Cytoscape.js) for the graph visualisation
- react-markdown + rehype-sanitize for AI answers
- Vitest + React Testing Library for tests
- ESLint (eslint-plugin-react, react-hooks) + Prettier

NO TypeScript. Use `.js` and `.jsx` files only — no `.ts`, no `.tsx`, no `tsconfig.json`, no
type annotations anywhere. Scaffold with the `react` Vite template, not `react-ts`.
No Redux, no MUI, no component library. Keep the dependency list short.

CRITICAL: the dev server MUST run on http://localhost:5173. The backend's CORS allow-list is
exact — no wildcard — and 5173 is what it permits by default. Any other port fails with an
opaque browser CORS error.

ARCHITECTURE
src/
  api/          fetch client + one module per resource (auth, users, roles, skills, graph, ai)
  api/shapes.js JSDoc @typedef blocks for every backend DTO + normalisers
  hooks/        TanStack Query hooks wrapping the api modules
  components/   presentational, reusable
  features/     one folder per screen
  routes/       route definitions + ProtectedRoute
  lib/          auth storage, error mapping, skill name→id resolution

Rules:
- One fetch wrapper. It attaches the bearer token, parses the standard error envelope, and
  throws an `ApiError extends Error` carrying { error, message, details, status }.
- Components never call fetch directly — always through a TanStack Query hook.
- On any 401: clear the token and redirect to /login. There is no refresh endpoint.

Since there is no compiler to catch shape mistakes, do these two things instead — they are
not optional:

1. `api/shapes.js` holds a JSDoc `@typedef` for every response in the contract, e.g.
   /** @typedef {{ id: string, name: string, category: string, description: string }} Skill */
   /** @typedef {{ id: string, name: string, email: string,
    *              targetRole: JobRole|null, skills: Skill[] }} UserProfile */
   Reference them with `@returns {Promise<UserProfile>}` on each api function. VS Code and
   WebStorm give you autocomplete and inline docs from these with zero build step.

2. Each api module ends with a small normaliser that guarantees the shape before it reaches
   a component — defaulting arrays to [] and `targetRole` to null. This is where a JS
   codebase earns back what the compiler would have given you: components can then render
   `profile.skills.map(...)` without a guard on every access. Example:
     const normaliseProfile = (raw) => ({
       ...raw, targetRole: raw?.targetRole ?? null, skills: raw?.skills ?? [],
     });

SCREENS TO BUILD

1. /register — name, email, password. Client-side validation matching the backend (name
   2–100, valid email, password 8–128). On success, immediately log the user in and go to
   /onboarding. Map a 409 onto the email field as "Email already registered". Map the 400
   `details` object onto per-field errors.

2. /login — email + password. On 401 show one neutral message ("Invalid email or password")
   and never reveal which field was wrong. Redirect to the originally requested route.

3. /onboarding — shown when the user has no target role yet. Two steps:
   a) pick a target role from cards (GET /api/roles), each showing name, description, and
      required-skill count;
   b) select current skills from a searchable, category-grouped multi-select
      (GET /api/skills), then POST each selected skill.
   Skip straight to /dashboard if a target role already exists.

4. /dashboard — the main screen.
   - Header: target role name + a "change role" action.
   - Progress: a ring or bar showing currentSkills vs (currentSkills + missingSkills).
   - "Your next steps": missingSkills from GET /api/users/me/skill-gap rendered as an
     ORDERED stepper. This list is already topologically sorted by the backend so
     prerequisites come first — preserve that order exactly, never alphabetise it.
   - "Skills you have": removable chips.
   - AI panel (see 8) docked in a sidebar or below.

5. /skills and /skills/:skillId — browsable catalogue grouped by category with search.
   Detail shows description, prerequisites ("learn before"), unlocks ("opens up"),
   technologies, and resources as external links with an icon per resource.type
   (DOCUMENTATION | GUIDE | TUTORIAL | ARTICLE | BOOK). Prerequisites and unlocks must be
   clickable to navigate between skills — that traversal is the product.

6. /roles and /roles/:roleId — role list; detail shows description, required skills, hiring
   companies, a "set as my target role" button, and a link to the role's skill tree
   (GET /api/graph/roles/{roleId}/skill-tree).

7. /graph — the graph explorer, from GET /api/graph/me.
   - Force-directed, interactive: drag, zoom, click a node to focus.
   - Colour nodes by type: User | JobRole | Skill | Technology.
   - Style edges by type: HAS_SKILL | TARGETS | REQUIRES | PREREQUISITE_OF | USES, with
     direction arrows — the direction is semantic (PREREQUISITE_OF points in learning order).
   - A legend, and type filters to toggle node/edge kinds.
   - Clicking a Skill node opens its detail panel.
   The backend guarantees every edge's source and target exist in nodes, ids are unique, and
   the payload is bounded — you do not need defensive filtering.

8. /learning-path — two skill pickers (from / to) and the resulting chain from
   GET /api/skills/learning-path, rendered as a horizontal stepper with hop count.
   IMPORTANT: `{"length": 0, "steps": []}` is a successful 200 meaning "not connected within
   5 hops". Render an informative empty state, NOT an error.

9. AI assistant panel — POST /api/ai/advice with only { question }.
   - Three preset question buttons: "What should I learn next?", "What skills am I missing?",
     "Give me a learning path from Java to Microservices."
   - `answer` is Markdown — render with react-markdown + rehype-sanitize. Plain text looks broken.
   - Show `recommendedSkills` as clickable chips and `reasoning` as a bulleted list.
   - Responses take 2–10s: show a skeleton/spinner and disable submit while in flight.
   - Handle 503 AI_UNAVAILABLE with a retry button, leaving the rest of the app usable.

FIVE INTEGRATION DETAILS THAT WILL BREAK YOU IF IGNORED

1. `skill-gap.missingSkills`, `skill-gap.currentSkills` and `ai.recommendedSkills` are arrays
   of skill NAMES (strings), not ids or objects. To make them clickable you must resolve
   name → id. Fetch GET /api/skills once, cache it with TanStack Query under an infinite
   staleTime, and build a Map<string, Skill>. Put this in lib/ as a single helper and reuse
   it everywhere. Fall back to a non-clickable chip if a name does not resolve.

2. POST /api/auth/register returns 201 with { message } and NO token. You must call
   /api/auth/login afterwards.

3. `targetRole` is null until the user sets one — in /api/users/me it is a nullable object,
   in /api/users/me/skill-gap a nullable string with both skill arrays empty. This is the
   default state of a brand-new account, so build that empty state first, not last.

4. DELETE /api/users/me/skills/{skillId} returns 204 with an EMPTY body. Do not call
   response.json() on it — that throws.

5. POST /api/users/me/skills/{skillId} is idempotent, so optimistic updates are safe. After
   any skill or target-role mutation, invalidate the ['profile'] and ['skill-gap'] queries —
   the gap is derived server-side and will otherwise go stale.

UX REQUIREMENTS
- Loading skeletons, not spinner-only screens, for dashboard and graph.
- Every list has a designed empty state.
- Errors render inline where the user can act on them; use the envelope's `message`, which is
  always safe to display.
- Responsive down to 768px. The graph may show a "best viewed on desktop" note on mobile.
- Keyboard accessible: focus states, labelled inputs, Escape closes modals.
- Optimistic updates for adding/removing skills, rolled back on error.

DELIVERABLES
- Working Vite app on port 5173, .env.example with VITE_API_BASE_URL=http://localhost:8080
- `api/shapes.js` with a JSDoc typedef for every DTO in the contract, plus normalisers
- Tests: the auth flow, the name→id resolver, skill-gap ordering preservation, and the
  normalisers (a null targetRole and a missing skills array must not throw)
- ESLint + Prettier configured and passing
- README: setup, the CORS/port requirement, and the backend env vars it depends on

START BY: reading FRONTEND_INTEGRATION.md end to end, then scaffolding the project
(`npm create vite@latest . -- --template react`), the API client, and the auth flow. Get
login → dashboard working against the live backend before building the graph view.
````

---

## Before you run it

Start the backend and confirm it is healthy:

```bash
./mvnw spring-boot:run
curl http://localhost:8080/api/health/db
# {"status":"UP","graphDatabase":"REACHABLE","aiAssistant":"CONFIGURED"}
```

If `graphDatabase` is not `REACHABLE`, fix that first — the frontend agent will otherwise
chase phantom bugs that are really backend connectivity.

## If you use a different frontend port

Vite defaults to 5173, which the backend already allows. If you change it, update the
backend's `FRONTEND_URL` to match and restart:

```yaml
# config/application-local.yml
frontend:
  url: http://localhost:3000
```

Multiple origins are comma-separated. Wildcards are deliberately not supported.
