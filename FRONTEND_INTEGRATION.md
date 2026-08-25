# DevGraph AI — Frontend Integration Contract

Every request and response below was captured from the running backend, not written from
memory. Treat this file as the source of truth; `/v3/api-docs` and `/swagger-ui.html` on a
running instance are generated from the same code.

- **Base URL (dev):** `http://localhost:8080`
- **Content type:** `application/json` on every request with a body
- **Auth:** `Authorization: Bearer <token>` on everything except the four public routes

---

## 1. Read this first — five things that will bite you

**1. `skill-gap` and `recommendedSkills` return skill *names*, not ids.**
`GET /api/users/me/skill-gap` gives you `["Git", "PostgreSQL", "Spring Boot"]` — plain
strings. There is no id in that payload, so you cannot link a gap item straight to
`/api/skills/{skillId}`. Fetch `GET /api/skills` once at app start, build a
`Map<name, id>`, and resolve through it. Same for `recommendedSkills` from the AI endpoint.

**2. Register does not log you in.** `POST /api/auth/register` returns `201` with
`{"message": "Registration successful"}` and **no token**. Call `POST /api/auth/login`
afterwards. The usual UX is to chain them automatically.

**3. `targetRole` is `null` until the user picks one.** In `GET /api/users/me` it is a
nullable object; in `GET /api/users/me/skill-gap` it is a nullable string, and both
`currentSkills` and `missingSkills` come back as `[]`. Design the dashboard's empty state
around this — it is the first thing a new user sees.

**4. An empty learning path is a success, not an error.** `GET /api/skills/learning-path`
returns `200` with `{"length": 0, "steps": []}` when two skills are not connected within
five hops. Render "no known path", not an error toast. A `404` there means one of the ids
does not exist; a `400` means you passed the same id twice.

**5. CORS is strict by design.** The backend allows exactly the origins in its
`FRONTEND_URL` env var — no wildcard, and credentials are enabled. Your dev server must run
on `http://localhost:5173` (the default) or the backend's `FRONTEND_URL` must be updated to
match. A mismatch shows up as an opaque browser CORS failure, not a backend error.

---

## 2. Authentication

### `POST /api/auth/register` — public

```json
{ "name": "Rahul Kewat", "email": "rahul@example.com", "password": "Password@123" }
```

`201 Created`
```json
{ "message": "Registration successful" }
```

Validation: `name` 2–100 chars, `email` valid format, `password` 8–128 chars.
Errors: `400 VALIDATION_FAILED`, `409 CONFLICT` (email taken), `503 DATABASE_UNAVAILABLE`.

### `POST /api/auth/login` — public

```json
{ "email": "rahul@example.com", "password": "Password@123" }
```

`200 OK`
```json
{
  "token": "eyJhbGciOiJIUzUxMiJ9...",
  "user": { "id": "user-a60d3b6b-...", "name": "Rahul Kewat", "email": "rahul@example.com" }
}
```

Errors: `401 UNAUTHORIZED` for both a wrong password *and* an unknown email — the message is
identical on purpose, so never tell the user which part was wrong.

### Token handling

The JWT carries `sub` (user id), `email`, `iss`, `iat`, `exp`. Default lifetime 24h.

- **There is no refresh endpoint.** On any `401` from a protected route: clear the token,
  redirect to `/login`. Do not retry.
- You may decode the payload client-side to pre-empt expiry (`exp` is a Unix second count),
  but never trust it for authorisation — that is the server's job.
- Store it in memory + `localStorage` for a take-home. Note in your README that
  `httpOnly` cookies would be the production choice; `localStorage` is XSS-readable.

---

## 3. User

### `GET /api/users/me`

```json
{
  "id": "user-a60d3b6b-29ba-4951-84ee-d3cc1e76fcb7",
  "name": "Rahul Kewat",
  "email": "fe@example.com",
  "targetRole": {
    "id": "role-java-backend",
    "name": "Java Backend Developer",
    "description": "Backend developer specializing in Java and Spring, ..."
  },
  "skills": [
    { "id": "skill-java", "name": "Java", "category": "Language", "description": "..." },
    { "id": "skill-sql",  "name": "SQL",  "category": "Data",     "description": "..." }
  ]
}
```

`targetRole` is `null` when unset. `skills` is `[]` for a new user.

### `POST /api/users/me/skills/{skillId}`

`200 OK` → the added skill. **Idempotent** — adding twice is not an error and creates one
edge, so you can fire it without checking current state.

```json
{ "id": "skill-java", "name": "Java", "category": "Language", "description": "..." }
```

`404 NOT_FOUND` if the skill id does not exist.

### `DELETE /api/users/me/skills/{skillId}`

`204 No Content`, **empty body** — do not call `response.json()`.
`404 NOT_FOUND` if the user does not currently have that skill.

### `PUT /api/users/me/target-role/{roleId}`

`200 OK` → the role. Replaces any previous target; a user always has exactly one.

```json
{ "id": "role-java-backend", "name": "Java Backend Developer", "description": "..." }
```

`404 NOT_FOUND` for an unknown role id.

### `GET /api/users/me/skill-gap`

```json
{
  "targetRole": "Java Backend Developer",
  "currentSkills": ["Java", "SQL"],
  "missingSkills": ["Git", "PostgreSQL", "Spring Boot", "REST APIs",
                    "Microservices", "Docker", "Kafka"]
}
```

**`missingSkills` is already sorted into learning order** — prerequisites first,
topologically sorted server-side. Render it as an ordered list or a stepper; do not
alphabetise it, you would destroy the meaning.

Names only — see gotcha #1.

---

## 4. Job roles

### `GET /api/roles`

Array, sorted by name.
```json
[{ "id": "role-data-engineer", "name": "Data Engineer", "description": "..." }]
```

Seeded ids: `role-java-backend`, `role-full-stack`, `role-data-engineer`, `role-devops`.

### `GET /api/roles/{roleId}`

```json
{
  "id": "role-java-backend",
  "name": "Java Backend Developer",
  "description": "...",
  "requiredSkills": [
    { "id": "skill-microservices", "name": "Microservices",
      "category": "Architecture", "description": "..." }
  ],
  "hiringCompanies": ["DataCore Analytics", "Northwind Systems"]
}
```

`requiredSkills` is sorted by **category then name** — not learning order. Only
`skill-gap.missingSkills` is learning-ordered.

---

## 5. Skills

### `GET /api/skills`

All skills, sorted by category then name. **Fetch this once and cache it** — it is your
name → id lookup table and your category grouping for filters.

### `GET /api/skills/{skillId}`

One hop of graph context in a single call:

```json
{
  "id": "skill-spring-boot",
  "name": "Spring Boot",
  "category": "Framework",
  "description": "Opinionated Spring framework for building production Java services.",
  "prerequisites": [{ "id": "skill-java", "name": "Java", "category": "Language", "description": "..." }],
  "unlocks":       [{ "id": "skill-rest-apis", "name": "REST APIs", "category": "Architecture", "description": "..." }],
  "technologies":  [{ "id": "tech-java", "name": "Java", "description": "..." }],
  "resources":     [{ "id": "res-spring-boot-home",
                      "title": "Spring Boot Project Documentation",
                      "url": "https://spring.io/projects/spring-boot",
                      "type": "DOCUMENTATION" }]
}
```

`prerequisites` = learn before. `unlocks` = becomes available after. `resource.type` is one
of `DOCUMENTATION | GUIDE | TUTORIAL | ARTICLE | BOOK` — use it to pick an icon.

### `GET /api/skills/{skillId}/technologies` and `/resources`

Narrower versions of the two arrays above, if you want to lazy-load them.

### `GET /api/skills/learning-path?from={skillId}&to={skillId}`

```json
{
  "fromSkillId": "skill-java",
  "toSkillId": "skill-microservices",
  "length": 3,
  "steps": [
    { "id": "skill-java", "name": "Java", ... },
    { "id": "skill-spring-boot", "name": "Spring Boot", ... },
    { "id": "skill-rest-apis", "name": "REST APIs", ... },
    { "id": "skill-microservices", "name": "Microservices", ... }
  ]
}
```

`length` is the hop count (`steps.length - 1`). `steps` is ordered start → end and includes
both endpoints. See gotcha #4 for the empty case.

---

## 6. Graph explorer

### `GET /api/graph/me`

```json
{
  "nodes": [
    { "id": "user-a60d...", "label": "Rahul Kewat", "type": "User" },
    { "id": "role-java-backend", "label": "Java Backend Developer", "type": "JobRole" },
    { "id": "skill-java", "label": "Java", "type": "Skill" },
    { "id": "tech-spring-boot", "label": "Spring Boot", "type": "Technology" }
  ],
  "relationships": [
    { "source": "user-a60d...", "target": "skill-java", "type": "HAS_SKILL" },
    { "source": "user-a60d...", "target": "role-java-backend", "type": "TARGETS" },
    { "source": "role-java-backend", "target": "skill-java", "type": "REQUIRES" },
    { "source": "skill-java", "target": "skill-spring-boot", "type": "PREREQUISITE_OF" },
    { "source": "skill-spring-boot", "target": "tech-spring-boot", "type": "USES" }
  ]
}
```

Guarantees you can rely on:

- `node.type` ∈ `User | JobRole | Skill | Technology`. Colour-code by it.
- `relationship.type` ∈ `HAS_SKILL | TARGETS | REQUIRES | PREREQUISITE_OF | USES`.
- `source`/`target` always reference an id present in `nodes` — the backend drops dangling
  edges, so a renderer will not crash on a missing node.
- Exactly one `User` node: the caller. Other users are never included.
- Node ids are unique; edges are de-duplicated.
- Bounded server-side (depth 4, 100 paths), so the payload cannot blow up.

Directions are semantic: `HAS_SKILL` and `TARGETS` always point *away* from the user,
`PREREQUISITE_OF` points in learning order. Draw arrows.

### `GET /api/graph/roles/{roleId}/skill-tree`

Same shape. The role is the root, with `REQUIRES` edges to its skills and
`PREREQUISITE_OF` chains beyond. Use it for a "explore this career path" view before the
user commits to a target. `404` for an unknown role.

---

## 7. AI assistant

### `POST /api/ai/advice`

```json
{ "question": "I know Java and SQL. What should I learn next?" }
```

Send **only** the question. There is no user field — the backend derives the user from your
JWT, and would ignore an id in the body. `question` is required, max 1000 chars.

`200 OK`
```json
{
  "answer": "To work toward your target role as a **Java Backend Developer**, ...",
  "recommendedSkills": ["PostgreSQL", "Spring Boot", "REST APIs", "Microservices", "Docker"],
  "reasoning": [
    "PostgreSQL builds directly on SQL, which you already have.",
    "Spring Boot builds directly on Java, which you already have.",
    "Spring Boot is a prerequisite of REST APIs, so learn it in that order."
  ]
}
```

- **`answer` contains Markdown** (`**bold**`, numbered lists, `\n\n`). Render it with a
  Markdown component, and sanitise the output. Plain text will look broken.
- `recommendedSkills` is graph-derived and learning-ordered, max 5. Safe to render as
  chips — every name exists in `/api/skills`.
- `reasoning` is one line per recommendation, max 5.
- Expect **2–10 seconds**. Show a loading state and disable the submit button.
- `503 AI_UNAVAILABLE` if the model call fails — offer a retry.
- If the backend has no API key configured, this still returns `200` with a deterministic
  graph-derived `answer`. Nothing special to handle.

Good starter prompts to surface as buttons: *"What should I learn next?"*,
*"What skills am I missing?"*, *"Give me a learning path from Java to Microservices."*

---

## 8. Health

`GET /api/health` → `{"status":"UP"}` — public, never touches the database.

`GET /api/health/db` → public. `200` when reachable, `503` when not:
```json
{ "status": "UP", "graphDatabase": "REACHABLE", "aiAssistant": "CONFIGURED" }
```
Useful for a dev-only status badge. `aiAssistant` is `CONFIGURED` or `NOT_CONFIGURED`.

---

## 9. Errors — one shape for everything

```json
{
  "error": "VALIDATION_FAILED",
  "message": "One or more fields are invalid.",
  "details": { "email": "Email must be a valid address.",
               "password": "Password must be between 8 and 128 characters." },
  "timestamp": "2026-08-24T16:46:22.987Z"
}
```

`details` is present **only** for validation failures; map it onto per-field form errors.
Everything else has just `error` + `message` + `timestamp`.

| Status | `error` | Frontend behaviour |
|---|---|---|
| 400 | `VALIDATION_FAILED` | Field-level errors from `details` |
| 400 | `MALFORMED_REQUEST` / `BAD_REQUEST` | Generic form error |
| 401 | `UNAUTHORIZED` | Clear token, redirect to `/login` |
| 403 | `FORBIDDEN` | "Not allowed" message |
| 404 | `NOT_FOUND` | Empty state, not a crash |
| 409 | `CONFLICT` | "Email already registered" on the email field |
| 500 | `INTERNAL_ERROR` | Generic toast + retry |
| 503 | `DATABASE_UNAVAILABLE` | "Service temporarily unavailable", retry |
| 503 | `AI_UNAVAILABLE` | Retry only the AI panel; rest of the app is fine |

`message` is always safe to display — the backend never puts internal detail in it.

---

## 10. Endpoint summary

| Method | Path | Auth | Success |
|---|---|---|---|
| POST | `/api/auth/register` | — | 201 |
| POST | `/api/auth/login` | — | 200 |
| GET | `/api/users/me` | ✓ | 200 |
| POST | `/api/users/me/skills/{skillId}` | ✓ | 200 |
| DELETE | `/api/users/me/skills/{skillId}` | ✓ | 204 |
| PUT | `/api/users/me/target-role/{roleId}` | ✓ | 200 |
| GET | `/api/users/me/skill-gap` | ✓ | 200 |
| GET | `/api/roles` | ✓ | 200 |
| GET | `/api/roles/{roleId}` | ✓ | 200 |
| GET | `/api/skills` | ✓ | 200 |
| GET | `/api/skills/{skillId}` | ✓ | 200 |
| GET | `/api/skills/{skillId}/technologies` | ✓ | 200 |
| GET | `/api/skills/{skillId}/resources` | ✓ | 200 |
| GET | `/api/skills/learning-path?from=&to=` | ✓ | 200 |
| GET | `/api/graph/me` | ✓ | 200 |
| GET | `/api/graph/roles/{roleId}/skill-tree` | ✓ | 200 |
| POST | `/api/ai/advice` | ✓ | 200 |
| GET | `/api/health` | — | 200 |
| GET | `/api/health/db` | — | 200/503 |

---

## 11. Seeded ids for local development

**Roles:** `role-java-backend`, `role-full-stack`, `role-data-engineer`, `role-devops`

**Skills** (21): `skill-java`, `skill-python`, `skill-typescript`, `skill-sql`, `skill-git`,
`skill-linux`, `skill-html-css`, `skill-spring-boot`, `skill-rest-apis`,
`skill-microservices`, `skill-postgresql`, `skill-redis`, `skill-kafka`, `skill-docker`,
`skill-kubernetes`, `skill-terraform`, `skill-cicd`, `skill-aws`, `skill-react`,
`skill-apache-spark`, `skill-airflow`

**Skill categories** (for filters/grouping): `Language`, `Data`, `Tooling`, `Frontend`,
`Framework`, `Architecture`, `Database`, `Messaging`, `DevOps`, `Cloud`

**A path that always resolves:** `from=skill-java&to=skill-microservices` → 3 hops.
**A path that is always empty:** `from=skill-react&to=skill-kafka`.
