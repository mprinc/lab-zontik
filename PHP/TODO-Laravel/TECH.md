# Technology Stack

## Stack Overview

| Layer | Technology | Version | Language |
|-------|-----------|---------|----------|
| Frontend UI | React | 19 | TypeScript |
| Frontend Build | Vite | 8 | TypeScript |
| Frontend Routing | React Router | 7 | TypeScript |
| Frontend HTTP | Axios | 1.x | TypeScript |
| Backend Framework | Laravel | 12 | PHP |
| Backend Auth | Laravel Sanctum | 4.x | PHP |
| Database | MySQL | 8.0 | SQL |
| Containerization | Docker + Docker Compose | 24+ | YAML |
| Web Server | Nginx | 1.25 | Config |
| CI/CD | GitHub Actions | - | YAML |
| Backend Tests | PHPUnit | 11 | PHP |
| Frontend Tests | Vitest | 4.x | TypeScript |
| Component Tests | Testing Library | 16.x | TypeScript |

## External Libraries

### Backend

| Library | Purpose | Why Chosen | Documentation |
|---------|---------|------------|---------------|
| **Laravel** | Full-stack PHP framework | Industry standard for PHP APIs, elegant syntax, rich ecosystem, built-in ORM/auth/validation | [laravel.com/docs](https://laravel.com/docs) |
| **Laravel Sanctum** | API token authentication | Lightweight, database-backed tokens, easy to revoke, built for SPA+API architecture | [laravel.com/docs/sanctum](https://laravel.com/docs/sanctum) |
| **PHPUnit** | Testing framework | Ships with Laravel, feature tests with built-in HTTP client and database assertions | [phpunit.de/documentation](https://phpunit.de/documentation.html) |
| **MySQL 8.0** | Relational database | Industry standard for Laravel apps, supports transactions, indexing, foreign keys, full-text search | [dev.mysql.com/doc](https://dev.mysql.com/doc/) |
| **Docker** | Containerization | Reproducible dev environment, matches production setup, easy onboarding | [docs.docker.com](https://docs.docker.com/) |
| **Nginx** | Web server / reverse proxy | Production-standard PHP serving via FastCGI, static file serving, load balancing | [nginx.org/en/docs](https://nginx.org/en/docs/) |

### Frontend

| Library | Purpose | Why Chosen | Documentation |
|---------|---------|------------|---------------|
| **React** | UI component library | Component-based architecture, large ecosystem, TypeScript support | [react.dev](https://react.dev) |
| **Vite** | Build tool / dev server | Fast HMR, TypeScript out of the box, proxy support for API development | [vite.dev](https://vite.dev) |
| **Axios** | HTTP client | Request/response interceptors (auth token injection), typed responses, error handling | [axios-http.com](https://axios-http.com) |
| **React Router** | Client-side routing | Standard React routing library, protected routes support, declarative route definitions | [reactrouter.com](https://reactrouter.com) |
| **Vitest** | Test runner | Vite-native (reuses transforms), Jest-compatible API, fast execution | [vitest.dev](https://vitest.dev) |
| **Testing Library** | Component test utilities | Tests user behavior (not implementation), encourages accessible markup, framework-agnostic queries | [testing-library.com](https://testing-library.com) |

## Key Patterns and Concepts (Laravel ↔ Node.js Mapping)

This table maps Laravel/PHP concepts to their Node.js/TypeScript equivalents to help developers familiar with the JS ecosystem understand the Laravel codebase.

| Laravel Concept | Node.js Equivalent | Description | Where Used |
|----------------|-------------------|-------------|------------|
| **Artisan CLI** | npm scripts / npx | Command-line tool for running migrations, generating code, starting servers | `php artisan serve`, `php artisan migrate` |
| **Eloquent ORM** | Prisma / Sequelize | Object-Relational Mapping — work with DB records as PHP objects | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Models/Todo.php` |
| **Migration** | Knex migrations / Prisma migrate | Version-controlled database schema changes | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/database/migrations/` |
| **Factory** | faker.js factory functions | Generate fake test data with Faker | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/database/factories/TodoFactory.php` |
| **Controller** | Express route handler | Handle HTTP requests and return responses | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Controllers/` |
| **FormRequest** | Zod / Joi validation | Validate request data before controller runs | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Requests/` |
| **Middleware** | Express middleware | Code that runs before/after the controller (auth, logging, CORS) | `auth:sanctum` in `routes/api.php` |
| **Policy** | CASL / custom guard middleware | Authorization — who can do what with which resource | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Policies/TodoPolicy.php` |
| **API Resource** | DTO / serializer | Transform model to JSON (controls response shape) | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Resources/TodoResource.php` |
| **Route Model Binding** | Express param middleware | Auto-resolve URL {id} to model instance (404 if not found) | `{todo}` in route definitions |
| **Service Container** | NestJS DI / Angular DI | Dependency injection — auto-resolve class dependencies | Implicit in controller constructors |
| **Eloquent Scopes** | Mongoose query helpers | Reusable query fragments (WHERE clauses) | `scopeActive()`, `scopeCompleted()` in `Todo.php` |
| **Tinker** | Node REPL | Interactive PHP shell with your app loaded | `php artisan tinker` |
| **`.env` / `config()`** | `process.env` / dotenv | Environment-specific configuration | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/.env` |
| **`$casts`** | Mongoose schema types | Auto-convert DB values to PHP types (boolean, date, etc.) | `'completed' => 'boolean'` in `Todo.php` |
| **`$fillable`** | Schema allowed fields | Mass-assignment protection (whitelist fields) | `['title', 'completed']` in `Todo.php` |
| **`#[Hidden]`** | `select: false` in Mongoose | Exclude fields from JSON serialization | `['password', 'remember_token']` in `User.php` |

## Development Setup

### Option A: Docker (recommended — matches production)

```bash
cd /Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel

# Start MySQL + PHP + Nginx
docker compose up -d

# Run migrations inside the container
docker compose exec app php artisan migrate

# API is at http://localhost:8080/api/...
# phpMyAdmin is at http://localhost:8081
```

### Option B: Native PHP + Docker MySQL

```bash
# Start only MySQL from Docker
docker compose up -d mysql

# Run Laravel natively (faster HMR)
cd /Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend
php artisan serve --port=8000
```

### Frontend (always runs natively)

```bash
cd /Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend
nvm use 20.19.6
npm run dev
```

Then open http://localhost:5173 in a browser.

### Prerequisites

- Docker + Docker Compose (for MySQL)
- PHP >= 8.3 (`brew install php`) — only for Option B
- Composer >= 2.x (`brew install composer`) — only for Option B
- Node.js >= 20.19.0 (`nvm use 20.19.6`)

## Infrastructure Files

| File | Purpose |
|------|---------|
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/docker-compose.yml` | Defines app, nginx, mysql, phpmyadmin services |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/Dockerfile` | Multi-stage PHP-FPM image with extensions |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/docker/nginx/default.conf` | Nginx reverse proxy config for PHP-FPM |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/.dockerignore` | Files excluded from Docker build context |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/.github/workflows/ci.yml` | GitHub Actions CI: PHP lint + tests (MySQL) + frontend tests |
