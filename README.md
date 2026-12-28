
# Neirah Role-Based Approvals and Audit Service

A web-based approval management system developed for the SE-09 technical assessment.

The application supports request submission, role-based approval workflows, multi-stage approvals, request history, dashboard statistics, and administrator audit monitoring.

## 1. Project Overview

The Neirah Approval Service allows users to submit expense and access requests for review.

The approval workflow is determined by the requested amount:

- LKR 10,000 or below: one approval.
- Above LKR 10,000: two approvals from different approvers.

The system records approval decisions and audit events to support accountability and traceability.

## 2. Technology Stack

### Frontend
- Next.js
- React
- TypeScript
- Tailwind CSS

### Backend
- Node.js
- Express.js
- TypeScript
- Prisma ORM

### Database
- PostgreSQL

### Testing
- Vitest
- Supertest

## 3. User Roles

### Requester
- Submit expense and access requests.
- View submitted requests.
- View request history and rejection reasons.
- View personal dashboard statistics.

### Approver
- View assigned pending requests.
- Approve or reject eligible requests.
- Provide rejection reasons.
- View statistics for assigned requests.

### Administrator
- View system-wide request statistics.
- Retrieve audit logs.
- Filter audit records by category, stage, state, and date.

## 4. Project Structure

```text

neirah-approvals/
│
├── backend/
│   │
│   ├── prisma/
│   │   ├── migrations/
│   │   │   ├── 20261228042819_init/
│   │   │   │   └── migration.sql
│   │   │   └── migration_lock.toml
│   │   │
│   │   ├── schema.prisma
│   │   └── seed.ts
│   │
│   ├── src/
│   │   ├── config/
│   │   │   └── database.ts
│   │   │
│   │   ├── controllers/
│   │   │   ├── approval.controller.ts
│   │   │   ├── audit.controller.ts
│   │   │   └── request.controller.ts
│   │   │
│   │   ├── routes/
│   │   │   └── request.routes.ts
│   │   │
│   │   ├── generated/
│   │   │   └── prisma/
│   │   │       ├── browser.ts
│   │   │       ├── client.ts
│   │   │       ├── commonInputTypes.ts
│   │   │       ├── enums.ts
│   │   │       ├── internal/
│   │   │       ├── models/
│   │   │       └── models.ts
│   │   │
│   │   ├── app.ts
│   │   └── server.ts
│   │
│   ├── tests/
│   │   ├── setup.test.ts
│   │   ├── request.controller.test.ts
│   │   ├── approval.controller.test.ts
│   │   ├── approval.reads.test.ts
│   │   ├── audit.controller.test.ts
│   │   └── concurrency.test.ts
│   │
│   ├── .env                  (local only, not committed)
│   ├── package.json
│   ├── package-lock.json
│   ├── prisma.config.ts
│   ├── tsconfig.json
│   └── vitest.config.mts
│
├── frontend/
│   │
│   ├── app/
│   │   ├── lib/
│   │   │   └── api.ts
│   │   ├── favicon.ico
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   │
│   ├── public/
│   │   ├── file.svg
│   │   ├── globe.svg
│   │   ├── next.svg
│   │   ├── vercel.svg
│   │   └── window.svg
│   │
│   ├── .env.local             (local only, not committed)
│   ├── .gitignore
│   ├── eslint.config.mjs
│   ├── next.config.ts
│   ├── package.json
│   ├── package-lock.json
│   └── tsconfig.json
│
├── docs/
│   ├── ERD.md
│   ├── permission-matrix.md
│   ├── API-DOCUMENTATION.md
│   ├── TEST-REPORT.md
│   └── AI-DISCLOSURE.md
│
├── .gitignore
└── README.md
```

## 5. Prerequisites

Install the following before running the application:

- Node.js
- npm
- PostgreSQL
- Git


## 6. Backend Setup

Open a terminal in the project root.

Navigate to the backend:

```bash
cd backend
```

Install dependencies:

```bash
npm install
```

Create a `.env` file inside the backend directory:

```env
DATABASE_URL="postgresql://USERNAME:PASSWORD@localhost:5432/neirah_approvals"
PORT=5000
```

Replace USERNAME and PASSWORD with your local PostgreSQL credentials.

Generate the Prisma client:

```bash
npx prisma generate
```

Validate the Prisma schema:

```bash
npx prisma validate
```

Apply database migrations:

```bash
npx prisma migrate deploy
```

Seed the database with demonstration roles and users:

```bash
npx prisma db seed
```

The seed operation creates or verifies three roles and four demonstration users. It is safe to run repeatedly.

**Important:** The demonstration user records contain placeholder password hashes. Authentication and password-based login are not implemented.

Start the backend:

```bash
npm run dev
```

Backend URL: `http://localhost:5000`


## 7. Frontend Setup

Open another terminal.

Navigate to the frontend:

```bash
cd frontend
```

Install dependencies:

```bash
npm install
```

Create a `.env.local` file:

```env
NEXT_PUBLIC_API_URL=http://localhost:5000
```

Start the frontend:

```bash
npm run dev
```

Frontend URL:

http://localhost:3000

## 8. Health Checks

Backend health:

http://localhost:5000/

Database health:

http://localhost:5000/health/db

## 9. Automated Testing

Navigate to the backend directory:

```bash
cd backend
```

Run the automated tests:

```bash
npm test
```

Run the real PostgreSQL concurrency integration test separately:

```bash
npx vitest run tests/concurrency.test.ts
```

The latest recorded full test run passed 63 tests across 6 test files.

## 10. API Endpoints

| Method | Endpoint | Description |
|---|---|---|
| POST | /requests | Submit request |
| POST | /requests/:id/decisions | Approve or reject |
| GET | /requests/approvals/inbox | Approval inbox |
| GET | /requests/my-requests | Requester submissions |
| GET | /requests/:id/history | Request history |
| GET | /requests/statistics | Dashboard statistics |
| GET | /requests/audit | Administrator audit logs |

See [API Documentation](docs/API-DOCUMENTATION.md) for request and response examples.

## 11. Technical Documentation

- [Entity Relationship Diagram](docs/ERD.md)
- [Permission Matrix](docs/permission-matrix.md)
- [API Documentation](docs/API-DOCUMENTATION.md)
- [Automated Test Report](docs/TEST-REPORT.md)
- [AI Assistance Disclosure](docs/AI-DISCLOSURE.md)

## 12. Important Security and Implementation Limitations

This assessment implementation currently uses client-supplied actor IDs to identify users.

Authentication and independent server-side identity verification have not been implemented.

Approver assignments are currently configured using demonstration user IDs in the request controller.

The application is intended as a development assessment prototype and requires additional authentication, authorization, and database security controls before production deployment.

Audit records have no public update or delete routes, but database-level append-only enforcement has not been implemented.

## 13. Development and Testing Notes

The application was developed and tested using a local PostgreSQL database.

Automated controller tests use mocked database operations, while the concurrency integration test uses the actual application and PostgreSQL database.

The test report records the latest verified execution results.

## 14. Author and Assessment

**Project:** Neirah Role-Based Approvals and Audit Service

**Assessment:** SE-09

**Repository:** [GitHub Repository](https://github.com/ushanikha-coder/neirah-approvals)
