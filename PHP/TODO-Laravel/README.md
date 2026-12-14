# TODO Laravel

A full-stack TODO application with Laravel backend API and React frontend. Uses MySQL, Docker, and GitHub Actions CI/CD.

## Tech Stack

- **Backend:** PHP 8.x, Laravel 12, Sanctum (API token auth)
- **Database:** MySQL 8.0 (via Docker), optimized composite indexes
- **Frontend:** React 19, TypeScript, Vite, Axios, React Router
- **Infrastructure:** Docker Compose (PHP-FPM + Nginx + MySQL + phpMyAdmin)
- **CI/CD:** GitHub Actions (PHPUnit + Vitest, matrix PHP 8.3/8.4)
- **Tests:** PHPUnit (29 backend), Vitest (18 frontend)

## Features

- User registration and login (API token authentication via Sanctum)
- CRUD operations for todos (create, read, update, delete)
- Toggle todo completion status
- Filter todos (All / Active / Completed)
- Authorization: each user can only manage their own todos
- Composite index optimization for filter queries

## Quick Start

### Option A: Full Docker (recommended)

```bash
# Start MySQL + PHP + Nginx + phpMyAdmin
docker compose up -d

# Run migrations
docker compose exec app php artisan migrate

# API: http://localhost:8080/api/...
# phpMyAdmin: http://localhost:8081
```

### Option B: Native PHP + Docker MySQL

```bash
# Start only MySQL
docker compose up -d mysql

# Install PHP deps + run backend
cd backend
composer install
cp .env.example .env
php artisan key:generate
php artisan migrate
php artisan serve

# API: http://localhost:8000/api/...
```

### Frontend (always native)

```bash
cd frontend
npm install
npm run dev

# App: http://localhost:5173
```

### Run Tests

```bash
# Backend (29 PHPUnit tests — uses SQLite in-memory for speed)
cd backend && php artisan test

# Frontend (18 Vitest tests)
cd frontend && npx vitest run
```

## Project Structure

```
TODO-Laravel/
├── backend/                 # Laravel 12 REST API
│   ├── app/
│   │   ├── Http/
│   │   │   ├── Controllers/ # AuthController, TodoController
│   │   │   ├── Requests/    # Form validation (Register, Login, StoreTodo, UpdateTodo)
│   │   │   └── Resources/   # JSON transformation (TodoResource)
│   │   ├── Models/          # User, Todo (Eloquent ORM)
│   │   └── Policies/        # TodoPolicy (authorization)
│   ├── database/
│   │   ├── factories/       # TodoFactory (test data)
│   │   └── migrations/      # Schema definitions + composite indexes
│   ├── routes/api.php       # API route definitions
│   └── tests/               # PHPUnit tests (Feature + Unit)
│
├── frontend/                # React + Vite + TypeScript
│   ├── src/
│   │   ├── api/             # HTTP client + service functions
│   │   ├── components/      # UI components (TodoList, TodoItem, etc.)
│   │   ├── context/         # React Context (AuthContext)
│   │   ├── hooks/           # Custom hooks (useAuth, useTodos)
│   │   ├── pages/           # Page components (Login, Register, Todo)
│   │   ├── styles/          # CSS styles
│   │   └── types/           # TypeScript interfaces
│   └── tests/               # Vitest component tests
│
├── docker-compose.yml       # Docker services (app, nginx, mysql, phpmyadmin)
├── Dockerfile               # PHP-FPM multi-stage build
├── docker/nginx/            # Nginx reverse proxy config
├── .github/workflows/ci.yml # GitHub Actions CI pipeline
├── ARCHITECTURE.md          # System architecture and data flows
├── TECH.md                  # Technology stack and Laravel↔Node.js mapping
└── TESTS.md                 # Test file listing and how to run tests
```

## Documentation

- [ARCHITECTURE.md](./ARCHITECTURE.md) — System architecture, component diagram, data flows
- [TECH.md](./TECH.md) — Technology stack, library descriptions, Laravel↔Node.js concept mapping
- [TESTS.md](./TESTS.md) — Test listing, how to run tests, testing patterns used

## API Endpoints

| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST | `/api/register` | No | Create account |
| POST | `/api/login` | No | Authenticate |
| POST | `/api/logout` | Yes | Revoke token |
| GET | `/api/user` | Yes | Get profile |
| GET | `/api/todos?filter=all\|active\|completed` | Yes | List todos |
| POST | `/api/todos` | Yes | Create todo |
| GET | `/api/todos/{id}` | Yes | Get todo |
| PUT | `/api/todos/{id}` | Yes | Update todo |
| DELETE | `/api/todos/{id}` | Yes | Delete todo |
| PATCH | `/api/todos/{id}/toggle` | Yes | Toggle completed |
