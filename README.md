# Movie Reviews API

RESTful API for managing movies, JWT-based user authentication, and movie reviews built with **Node.js**, **Express**, **TypeScript**, **MongoDB (Mongoose)**, **Zod**, **Swagger/OpenAPI 3.0**, and **Jest + Supertest**.

---

## Architecture & Design Decisions

### Layered Architecture
The codebase separates HTTP transport, validation, business logic, and persistence:

```text
src/
├── config/        # Environment validation (Zod), MongoDB connection, Swagger/OpenAPI setup
├── controllers/   # Thin HTTP handlers wrapped with asyncHandler
├── middlewares/   # JWT auth & role guard, Zod request validation, 404 & centralized error handler
├── models/        # Mongoose schemas (User, Movie, Review)
├── routes/        # Express routers with OpenAPI 3.0 JSDoc annotations
├── services/      # Domain/business logic, aggregation, cascade deletion, ownership checks
├── types/         # Shared TypeScript & Express Request augmentation types
├── utils/         # AppError factories, JWT helpers, asyncHandler, permissions, regex escaping
├── validators/    # Reusable Zod schemas for body, query, and ObjectId params
├── app.ts         # Express app exported separately for Supertest
├── server.ts      # Production/local server entrypoint (connects via MONGO_URI)
└── server.memory.ts # Zero-install local demo server backed by mongodb-memory-server with seeded data
```

### Key Design Decisions
- **App / Server Split:** `src/app.ts` builds the Express instance without opening a network port or DB connection so Supertest integration suites stay fast and deterministic.
- **Role Escalation Prevention:** `POST /api/auth/register` validates with Zod (stripping unknown fields like `role`) and explicitly persists `role: 'user'` in the service layer.
- **Required `actors: string[]`:** Every movie requires a non-empty array of trimmed actor names enforced in both Zod validators and Mongoose schema validators, indexed in MongoDB, searchable via `?search=` and `?actor=`, and documented in OpenAPI.
- **One Review per User per Movie:** Enforced by both a service-level check and a MongoDB unique compound index `{ movie: 1, user: 1 }`, returning `409 CONFLICT` on duplicates.
- **MongoDB Aggregation for Movie Stats:** `GET /api/movies/:id` computes `reviewCount` and `averageRating` (rounded to 2 decimals, `0` when no reviews exist) dynamically via `Review.aggregate(...)`, avoiding stale denormalized counters.
- **Cascade Delete:** `DELETE /api/movies/:id` removes all reviews referencing that movie (`Review.deleteMany({ movie })`) before deleting the movie document.
- **Explicit Test Split:**
  - `tests/unit/` — isolated unit tests for validators, services, and middlewares using Jest mocks.
  - `tests/integration/` — full HTTP + persistence tests using Supertest and `mongodb-memory-server`.

---

## Setup & Running Locally

### Prerequisites
- Node.js 20+
- npm 10+
- MongoDB (optional if using `npm run dev:memory`)

### 1. Install Dependencies
```bash
npm install
```

### 2. Configure Environment (for `npm run dev`)
```bash
cp .env.example .env
```

| Variable | Default | Description |
| --- | --- | --- |
| `PORT` | `3000` | HTTP server port |
| `MONGO_URI` | `mongodb://localhost:27017/movie-reviews-api` | MongoDB connection string (`MONGODB_URI` is also accepted) |
| `JWT_SECRET` | `dev-only-jwt-secret` | Secret key for signing JWTs |
| `JWT_EXPIRES_IN` | `15m` | JWT access token expiration |
| `CORS_ORIGIN` | `*` | Allowed CORS origin(s) |

### 3. Start the Server

**Option A — Zero-Install Demo Mode (In-Memory MongoDB + Seeded Data):**
```bash
npm run dev:memory
```
Boots an in-memory MongoDB instance pre-seeded with 4 sample movies, 4 reviews, and 2 demo accounts:
- Regular user: `demo@example.com` / `Password123!`
- Admin user: `admin@example.com` / `Admin123!`

**Option B — Local / Remote MongoDB (`MONGO_URI`):**
```bash
npm run dev
```

**Production Build:**
```bash
npm run build
npm start
```

---

## Swagger / OpenAPI Documentation

Once the server is running:
- **Interactive Swagger UI:** http://localhost:3000/api-docs
- **Raw OpenAPI 3.0 JSON:** http://localhost:3000/api-docs.json

### Authorizing in Swagger UI
1. Call `POST /api/auth/login` (e.g. `demo@example.com` / `Password123!` in `dev:memory` mode) or `POST /api/auth/register`.
2. Copy the returned `token`.
3. Click the **Authorize** button at the top right of `/api-docs`, paste the token into `bearerAuth`, and click **Authorize**.
4. Protected endpoints (`GET /api/auth/me`, `POST/PATCH/DELETE /api/movies`, `POST /api/movies/:movieId/reviews`, `PATCH/DELETE /api/reviews/:id`) will automatically include `Authorization: Bearer <token>`.

---

## API Endpoints

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/health` | Public | Service health check |
| `POST` | `/api/auth/register` | Public | Register a new user (`role` forced to `'user'`) |
| `POST` | `/api/auth/login` | Public | Authenticate and receive a JWT |
| `GET` | `/api/auth/me` | Bearer JWT | Get current authenticated user profile |
| `GET` | `/api/movies` | Public | List movies (`search`, `genre`, `year`, `actor`, `page`, `limit`, `sortBy`, `sortOrder`) |
| `GET` | `/api/movies/:id` | Public | Get movie details with aggregated `reviewCount` & `averageRating` |
| `POST` | `/api/movies` | Bearer JWT | Create a movie (requires non-empty `actors: string[]`) |
| `PATCH` | `/api/movies/:id` | Owner or Admin | Update movie fields |
| `DELETE` | `/api/movies/:id` | Owner or Admin | Delete movie and cascade delete all of its reviews |
| `GET` | `/api/movies/:movieId/reviews` | Public | List paginated reviews for a movie |
| `POST` | `/api/movies/:movieId/reviews` | Bearer JWT | Create a review (`rating` 1–5, `text`; 1 per user per movie) |
| `GET` | `/api/reviews/:id` | Public | Get a single review by ID |
| `PATCH` | `/api/reviews/:id` | Owner or Admin | Update a review |
| `DELETE` | `/api/reviews/:id` | Owner or Admin | Delete a review |

---

## Running Tests & Quality Checks

```bash
# Run all unit and integration tests
npm test

# Run isolated unit tests only (tests/unit/)
npm run test:unit

# Run Supertest + mongodb-memory-server integration tests only (tests/integration/)
npm run test:integration

# Run with coverage report
npm run test:coverage

# TypeScript strict typecheck & build
npm run typecheck
npm run build
```
