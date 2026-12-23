# Movie Reviews API — Architecture Plan

## Overview

RESTful API for managing movies, user authentication, and movie reviews built with **Node.js**, **Express**, **TypeScript**, **MongoDB (Mongoose)**, **Zod**, **Swagger/OpenAPI 3.0**, and **Jest + Supertest**.

---

## Tech Stack

- **Runtime & Language:** Node.js, TypeScript (`strict: true`)
- **Web Framework:** Express 4
- **Database & ODM:** MongoDB + Mongoose 8
- **Validation:** Zod
- **Authentication:** JWT (access + refresh tokens) & `bcryptjs` password hashing
- **API Docs:** OpenAPI 3.0 via `swagger-jsdoc` + `swagger-ui-express` (`/api-docs`, `/api-docs.json`)
- **Security & Logging:** `helmet`, `cors`, `morgan`
- **Testing:** Jest (`ts-jest`), Supertest, `mongodb-memory-server`

---

## Project Structure

```text
movie-reviews-api/
├── docs/
│   └── architecture.md
├── src/
│   ├── config/
│   │   ├── database.ts        # Mongoose connection & teardown helpers
│   │   ├── env.ts             # Zod-validated environment config
│   │   └── swagger.ts         # OpenAPI 3.0 base spec & Swagger UI setup
│   ├── controllers/           # Thin HTTP request/response handlers (Phases 1–3)
│   ├── middlewares/
│   │   ├── auth.ts            # JWT verification & role guard (Phase 1)
│   │   ├── errorHandler.ts    # Centralized AppError / Zod / Mongoose error handling
│   │   ├── notFound.ts        # 404 JSON response handler
│   │   └── validate.ts        # Reusable Zod schema validation middleware
│   ├── models/                # Mongoose models: User, Movie, Review (Phases 1–3)
│   ├── routes/
│   │   ├── index.ts           # Root API router
│   │   └── health.routes.ts   # GET /health
│   ├── services/              # Business logic layer (Phases 1–3)
│   ├── utils/
│   │   └── AppError.ts        # Operational HTTP error class
│   ├── validators/            # Zod schemas per resource (Phases 1–3)
│   ├── app.ts                 # Express app definition (exported for Supertest)
│   └── server.ts              # Process bootstrap, DB connect & graceful shutdown
└── tests/
    ├── unit/                  # Isolated unit tests for services, validators, middlewares (mocks only)
    └── integration/           # Supertest + mongodb-memory-server end-to-end API tests
```

---

## Data Models & Key Additions

### User (Phase 1 — `feat/auth`)
- `name: string` (required, trimmed)
- `email: string` (required, unique, lowercase, trimmed)
- `passwordHash: string` (required, `select: false`)
- `role: 'user' | 'admin'` (default `'user'`)
- `timestamps: true`

### Movie (Phase 2 — `feat/movies`)
- `title: string` (required, trimmed)
- `description: string` (required, trimmed)
- `releaseYear: number` (required, integer, reasonable range e.g. `1888–currentYear+5`)
- `genres: string[]` (required, non-empty array of trimmed strings)
- `director: string` (required, trimmed)
- **`actors: string[]` (required, non-empty array of trimmed strings)**
  - **Mongoose schema:** Required array of trimmed non-empty strings with validator enforcing `actors.length >= 1` and non-empty elements; indexed for search/filtering.
  - **Zod validators:**
    - Create: `actors: z.array(z.string().trim().min(1, 'Actor name cannot be empty')).min(1, 'At least one actor is required')`
    - Update: optional, but when supplied must satisfy the same non-empty trimmed array constraint.
  - **Search & Filtering:** Full-text / case-insensitive regex search (`q`) matches across `title`, `director`, and `actors`, plus dedicated `actor` query filter (e.g., `GET /api/v1/movies?actor=...`).
  - **OpenAPI 3.0 schema:**
    ```yaml
    actors:
      type: array
      minItems: 1
      items:
        type: string
        minLength: 1
      example: ["Leonardo DiCaprio", "Joseph Gordon-Levitt"]
    ```
    Listed in `Movie.required` and `CreateMovieInput.required`.
- `averageRating: number` (default `0`, recomputed on review mutations)
- `reviewCount: number` (default `0`, recomputed on review mutations)
- `createdBy: ObjectId` (ref `User`)
- `timestamps: true`

### Review (Phase 3 — `feat/reviews`)
- `movie: ObjectId` (ref `Movie`, required)
- `user: ObjectId` (ref `User`, required)
- `rating: number` (required, integer `1–5`)
- `comment: string` (required, trimmed)
- Unique compound index on `{ movie: 1, user: 1 }` (one review per user per movie)
- `timestamps: true`

---

## Testing Strategy

The `tests/` directory is explicitly split into two suites:

1. **`tests/unit/`** (`npm run test:unit`)
   - Isolated unit tests for **services**, **Zod validators**, and **middlewares** using Jest mocks (`jest.fn()` / `jest.mock()`).
   - Fast execution with zero database or network dependencies.
2. **`tests/integration/`** (`npm run test:integration`)
   - Full HTTP API & persistence tests using **Supertest** against the exported Express `app` and an in-memory MongoDB instance via **`mongodb-memory-server`**.
   - Verifies routing, validation, auth guards, MongoDB constraints, search (including `actors`), and error responses.

---

## Delivery Phases

- **Phase 0 (`main`):** Repo bootstrap, TypeScript/Express/Jest/Swagger setup, base middlewares, `/health` endpoint + passing test.
- **Phase 1 (`feat/auth`):** User model, register/login/me endpoints, JWT auth & RBAC middleware, unit + integration tests.
- **Phase 2 (`feat/movies`):** Movie CRUD, pagination/sorting/filtering/search (including `actors: string[]`), OpenAPI docs, unit + integration tests.
- **Phase 3 (`feat/reviews`):** Review CRUD, average rating & review count aggregation, ownership/admin guards, OpenAPI docs, unit + integration tests.
- **Phase 4 (`chore/hardening`):** Final OpenAPI polish, rate limiting, coverage verification, README & CI checks.
