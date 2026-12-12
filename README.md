# Event Ticket Booking System (Incubyte TDD Kata)

A full-stack Event Ticket Booking System built using strict vertical-slice Test-Driven Development (**Red → Green → Refactor**), backed by a real SQLite database via Prisma ORM, an Express + TypeScript REST API, and a React + TypeScript + Tailwind CSS frontend.

---

## 1. Architecture & Tech Stack

### Architecture Highlights
- **Layered Backend (`Routes → Controllers → Services → Repositories`)**:
  - **Routes (`backend/src/routes/`)**: Bind HTTP paths to authentication (`authenticate`) and authorization (`requireAdmin`) middleware.
  - **Controllers (`backend/src/controllers/`)**: Parse request parameters/bodies with Zod schemas and delegate to domain services via `asyncHandler`.
  - **Services (`backend/src/services/`)**: Enforce business rules (duplicate email/event code checks, role assignment, ownership rules, past-event guards).
  - **Repositories (`backend/src/repositories/`)**: Encapsulate all Prisma ORM queries and atomic SQLite transactions.
- **Atomic Seat Locking (`$transaction` + Conditional `updateMany`)**:
  - Ticket booking (`POST /api/events/:id/book`) executes inside `prisma.$transaction`, issuing a conditional `tx.event.updateMany` (`where: { id, seatsAvailable: { gte: tickets }, dateTime: { gt: now } }`) as the first statement to prevent overselling under concurrent requests and avoid SQLite read-to-write lock upgrade deadlocks.
  - Cancellation (`POST /api/bookings/:id/cancel`) likewise runs inside `prisma.$transaction` with a conditional `tx.booking.updateMany` (`status: CONFIRMED`, `event: { dateTime: { gt: now } }`) so concurrent cancel requests cannot double-refund `seatsAvailable`.
- **Price Snapshotting**:
  - `totalPrice = event.ticketPrice * tickets` is computed and persisted on `Booking` at booking time, preserving historical booking totals even if an admin later updates an event's `ticketPrice`.

### Tech Stack
- **Backend**: Node.js, TypeScript, Express, Zod, `bcryptjs`, `jsonwebtoken`, Prisma ORM (SQLite), Vitest, Supertest
- **Frontend**: React 18, TypeScript, Vite, Tailwind CSS, React Router, Axios, Lucide Icons, Vitest, React Testing Library
- **Database**: SQLite (`file:./dev.db` for development, `file:./test.db` for Vitest integration tests)

---

## 2. Local Setup & Run Instructions

### Prerequisites
- Node.js `v20+` (verified on `v22.13.1`) and `npm`

### Backend Setup (`backend/`)
1. Navigate to the backend directory and install dependencies:
   ```bash
   cd backend
   npm install
   ```
2. Configure environment variables (`.env` from `.env.example`):
   ```bash
   cp .env.example .env
   ```
   Default `backend/.env`:
   ```env
   DATABASE_URL="file:./dev.db"
   JWT_SECRET="dev-secret-change-in-production"
   PORT=3000
   ```
3. Generate Prisma Client, apply database migrations, and seed sample data:
   ```bash
   npx prisma generate
   npx prisma migrate deploy
   npx prisma db seed
   ```
4. Start the backend development server (runs on `http://localhost:3000`):
   ```bash
   npm run dev
   ```
5. Run backend integration tests (runs migrations against `file:./test.db` and resets tables before each test file):
   ```bash
   npx vitest run
   ```

### Frontend Setup (`frontend/`)
1. Navigate to the frontend directory and install dependencies:
   ```bash
   cd frontend
   npm install
   ```
2. (Optional) Configure `frontend/.env` if your backend runs on a non-default URL (defaults to `http://localhost:3000/api`):
   ```bash
   cp .env.example .env
   ```
3. Start the frontend Vite dev server (runs on `http://localhost:5173`):
   ```bash
   npm run dev
   ```
4. Run frontend unit/component tests:
   ```bash
   npx vitest run
   ```

### Seeded Test Credentials
The `npx prisma db seed` script provisions two accounts and six upcoming events (including one sold-out event `COM-LIVE-2027`):

| Role  | Email               | Password    |
| ----- | ------------------- | ----------- |
| ADMIN | `admin@example.com` | `Admin@123` |
| USER  | `user@example.com`  | `User@123`  |

---

## 3. REST API Endpoint Reference

All `/api/events` and `/api/bookings` endpoints require an `Authorization: Bearer <token>` header.

| Method | Path                        | Auth / Role        | Description                                                                 |
| ------ | --------------------------- | ------------------ | --------------------------------------------------------------------------- |
| POST   | `/api/auth/register`        | Public             | Register a new `USER` account (hashes password; `409` on duplicate email)   |
| POST   | `/api/auth/login`           | Public             | Authenticate user and return JWT + user profile (`401` on bad credentials)  |
| GET    | `/api/events`               | Authenticated      | List upcoming events (`dateTime > now`) ordered by date ascending           |
| GET    | `/api/events/search`        | Authenticated      | Filter events by `name`, `venue`, `category`, `startDate`, `endDate`, `minPrice`, `maxPrice` |
| POST   | `/api/events`               | `ADMIN` only       | Create a new event (`409` on duplicate `eventCode`)                         |
| PUT    | `/api/events/:id`           | `ADMIN` only       | Update event details (`409` on duplicate `eventCode`)                       |
| DELETE | `/api/events/:id`           | `ADMIN` only       | Delete an event (`404` if not found)                                        |
| POST   | `/api/events/:id/add-seats` | `ADMIN` only       | Increment `seatsAvailable` by a whole integer `>= 1`                        |
| POST   | `/api/events/:id/book`      | Authenticated      | Atomically book `tickets` (`>= 1` integer), decrement seats, snapshot price |
| GET    | `/api/bookings/me`          | Authenticated      | List logged-in user's bookings with nested event details                    |
| POST   | `/api/bookings/:id/cancel`  | Authenticated Owner| Atomically cancel `CONFIRMED` booking before event start & restore seats    |

---

## 4. Screenshots

- **Login & Demo Credential Autofill**  
  ![Login Page](docs/screenshots/01-login.png)

- **Events Dashboard & Search Filters**  
  ![Events Dashboard](docs/screenshots/02-events-dashboard.png)

- **Atomic Ticket Booking Modal**  
  ![Booking Modal](docs/screenshots/03-booking-modal.png)

- **My Bookings & Cancellation**  
  ![My Bookings Page](docs/screenshots/04-my-bookings.png)

- **Admin Event Management Controls**  
  ![Admin Controls](docs/screenshots/05-admin-controls.png)

---

## 5. Test Report

### Backend Test Suite (`cd backend && npx vitest run`)
```text
The CJS build of Vite's Node API is deprecated. See https://vite.dev/guide/troubleshooting.html#vite-cjs-node-api-deprecated for more details.

 RUN  v2.1.9 C:/Users/Aman Kumar Singh/.gemini/antigravity/scratch/event-ticket-booking-system/backend

 ✓ tests/events.test.ts (12 tests) 16028ms
   ✓ Events CRUD & Search API > POST /api/events > allows ADMIN to create an event 387ms
 ✓ tests/my-bookings.test.ts (8 tests) 14928ms
   ✓ My Bookings & Cancellation API > GET /api/bookings/me > lists only the authenticated user bookings with event details 350ms
 ✓ tests/booking.test.ts (9 tests) 15341ms
   ✓ Seat Management & Atomic Booking API > POST /api/events/:id/add-seats > allows ADMIN to increment seatsAvailable with whole integer >= 1 407ms
 ✓ tests/auth.test.ts (10 tests) 14812ms
   ✓ Auth API & Middleware > POST /api/auth/register > registers a new user with hashed password and default USER role 481ms
   ✓ Auth API & Middleware > POST /api/auth/login > returns JWT and user profile on valid credentials 337ms
   ✓ Auth API & Middleware > POST /api/auth/login > rejects wrong password with 401 344ms
   ✓ Auth API & Middleware > authenticate & requireAdmin middleware > allows ADMIN on requireAdmin 336ms

 Test Files  4 passed (4)
      Tests  39 passed (39)
   Start at  16:24:23
   Duration  73.09s (transform 619ms, setup 705ms, collect 7.54s, tests 61.11s, environment 2ms, prepare 1.77s)
```

### Frontend Test Suite (`cd frontend && npx vitest run`)
```text
 RUN  v2.1.9 C:/Users/Aman Kumar Singh/.gemini/antigravity/scratch/event-ticket-booking-system/frontend

stderr | tests/MyBookingsAndAuth.test.tsx > LoginPage & MyBookingsPage > autofills admin and user demo credentials on LoginPage
⚠️ React Router Future Flag Warning: React Router will begin wrapping state updates in `React.startTransition` in v7. You can use the `v7_startTransition` future flag to opt-in early. For more information, see https://reactrouter.com/v6/upgrading/future#v7_starttransition.
⚠️ React Router Future Flag Warning: Relative route resolution within Splat routes is changing in v7. You can use the `v7_relativeSplatPath` future flag to opt-in early. For more information, see https://reactrouter.com/v6/upgrading/future#v7_relativesplatpath.

stderr | tests/EventsDashboard.test.tsx > EventsDashboard > disables Book button with "Sold Out" when seatsAvailable === 0 and "Event Started" when event is in the past
⚠️ React Router Future Flag Warning: React Router will begin wrapping state updates in `React.startTransition` in v7. You can use the `v7_startTransition` future flag to opt-in early. For more information, see https://reactrouter.com/v6/upgrading/future#v7_starttransition.
⚠️ React Router Future Flag Warning: Relative route resolution within Splat routes is changing in v7. You can use the `v7_relativeSplatPath` future flag to opt-in early. For more information, see https://reactrouter.com/v6/upgrading/future#v7_relativesplatpath.

 ✓ tests/MyBookingsAndAuth.test.tsx (2 tests) 501ms
   ✓ LoginPage & MyBookingsPage > autofills admin and user demo credentials on LoginPage 395ms
 ✓ tests/EventsDashboard.test.tsx (5 tests) 2429ms
   ✓ EventsDashboard > disables Book button with "Sold Out" when seatsAvailable === 0 and "Event Started" when event is in the past 444ms
   ✓ EventsDashboard > submits search filter form with query parameters to /events/search and resets filters 1310ms
   ✓ EventsDashboard > opens booking modal, updates live total price, and submits booking 373ms

 Test Files  2 passed (2)
      Tests  7 passed (7)
   Start at  16:25:09
   Duration  9.49s (transform 566ms, setup 1.65s, collect 1.96s, tests 2.93s, environment 5.88s, prepare 3.06s)
```

---

## My AI Usage

- **Tools Used**: Antigravity and Gemini.
- **How They Were Used**:
  - **Architecture Brainstorming**: Designed the monorepo layout, Prisma SQLite schema (`User`, `Event`, `Booking`), and clean SOLID separation (`Routes → Controllers → Services → Repositories`) with shared error and validation layers.
  - **Strict Red → Green → Refactor Vertical-Slice Scaffolding**: Authored failing Supertest/Vitest integration tests first for each vertical slice (Auth, Events CRUD & Search, Seat Management & Booking, My Bookings & Cancellation) and verified Red failures before writing implementation code.
  - **Concurrency & Edge-Case Test Generation**: Constructed parallel `Promise.all` tests for simultaneous ticket bookings and concurrent cancellations to prove zero seat overselling and zero double-refunds against real SQLite.
  - **Frontend Assembly**: Scaffolded the Vite + React + TypeScript + Tailwind CSS UI (`AuthContext`, `Navbar`, `EventCard`, modals, `EventsDashboard`, `MyBookingsPage`) along with React Testing Library component specs.
- **Reflection**: AI substantially accelerated boilerplate setup, Zod schema authoring, and multi-layer test scaffolding. At the same time, human engineering oversight remained essential to enforce strict TDD commit boundaries (never writing implementation before failing tests), choose write-first conditional `updateMany` inside Prisma `$transaction` to avoid SQLite read-to-write lock contention, and verify domain invariants such as booking-time `totalPrice` snapshotting, past-event guards, and role-based access control.
