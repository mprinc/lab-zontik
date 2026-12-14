# Architecture

## Overview

A full-stack TODO application with separate backend API and frontend SPA. The backend handles data persistence and authentication, the frontend provides the user interface. Communication is via REST API with JSON payloads and Bearer token authentication.

## System Diagram

```
┌──────────────────────────────┐          ┌──────────────────────────────┐
│       React Frontend         │          │       Laravel Backend        │
│       (Vite + TypeScript)    │          │       (PHP 8.5)              │
│                              │          │                              │
│  ┌────────────────────────┐  │  REST    │  ┌────────────────────────┐  │
│  │  Pages                 │  │  API     │  │  Middleware             │  │
│  │  ├── LoginPage         │  │ (JSON)   │  │  └── auth:sanctum      │  │
│  │  ├── RegisterPage      │  ├─────────►│  ├────────────────────────┤  │
│  │  └── TodoPage          │  │          │  │  Controllers            │  │
│  ├────────────────────────┤  │          │  │  ├── AuthController     │  │
│  │  Components            │  │◄─────────┤  │  └── TodoController     │  │
│  │  ├── TodoList          │  │          │  ├────────────────────────┤  │
│  │  ├── TodoItem          │  │          │  │  Models                 │  │
│  │  ├── TodoForm          │  │          │  │  ├── User               │  │
│  │  ├── FilterBar         │  │          │  │  └── Todo               │  │
│  │  └── Layout            │  │          │  ├────────────────────────┤  │
│  ├────────────────────────┤  │          │  │  Policies               │  │
│  │  Hooks                 │  │          │  │  └── TodoPolicy         │  │
│  │  ├── useAuth           │  │          │  ├────────────────────────┤  │
│  │  └── useTodos          │  │          │  │  FormRequests           │  │
│  ├────────────────────────┤  │          │  │  ├── RegisterRequest    │  │
│  │  Context               │  │          │  │  ├── LoginRequest       │  │
│  │  └── AuthContext       │  │          │  │  ├── StoreTodoRequest   │  │
│  ├────────────────────────┤  │          │  │  └── UpdateTodoRequest  │  │
│  │  API Layer             │  │          │  ├────────────────────────┤  │
│  │  ├── client.ts         │  │          │  │  Resources              │  │
│  │  ├── auth.ts           │  │          │  │  └── TodoResource       │  │
│  │  └── todos.ts          │  │          │  └────────────┬───────────┘  │
│  └────────────────────────┘  │          │               │              │
│                              │          │  ┌────────────▼───────────┐  │
└──────────────────────────────┘          │  │     MySQL 8.0          │  │
     http://localhost:5173                │  │   (todo_laravel DB)    │  │
                                          │  └────────────────────────┘  │
                                          └──────────────────────────────┘
                                               http://localhost:8000

Docker environment (docker compose up):
┌─────────────┐  ┌──────────┐  ┌──────────┐  ┌─────────────┐
│  app (PHP)  │──│  nginx   │──│  mysql   │──│ phpmyadmin  │
│  :9000      │  │  :8080   │  │  :3306   │  │  :8081      │
└─────────────┘  └──────────┘  └──────────┘  └─────────────┘
```

## Components

### Backend (Laravel)

| Layer | Role | Key Files |
|-------|------|-----------|
| **Routes** | Maps URLs to controller methods | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/routes/api.php` |
| **Middleware** | Auth check before controller runs | `auth:sanctum` (Sanctum package) |
| **Controllers** | Handle HTTP requests, call models, return responses | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Controllers/AuthController.php`, `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Controllers/TodoController.php` |
| **FormRequests** | Validate request data before controller runs | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Requests/` (4 files) |
| **Models** | ORM — map to database tables, define relationships | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Models/User.php`, `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Models/Todo.php` |
| **Policies** | Authorization — who can do what | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Policies/TodoPolicy.php` |
| **Resources** | Transform models to JSON responses | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/app/Http/Resources/TodoResource.php` |
| **Migrations** | Version-controlled database schema | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/database/migrations/` |
| **Factories** | Generate fake test data | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/database/factories/TodoFactory.php` |

### Frontend (React)

| Layer | Role | Key Files |
|-------|------|-----------|
| **Types** | TypeScript interfaces (framework-agnostic) | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/src/types/index.ts` |
| **API Layer** | HTTP client and service functions | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/src/api/client.ts`, `auth.ts`, `todos.ts` |
| **Context** | Global auth state via React Context | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/src/context/AuthContext.tsx` |
| **Hooks** | State management and business logic | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/src/hooks/useAuth.ts`, `useTodos.ts` |
| **Components** | UI building blocks | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/src/components/` (7 files) |
| **Pages** | Top-level route components | `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/src/pages/` (3 files) |

## Communication (API Endpoints)

| Method | Endpoint | Auth | Controller | Description |
|--------|----------|------|------------|-------------|
| POST | `/api/register` | No | `AuthController::register` | Create account + get token |
| POST | `/api/login` | No | `AuthController::login` | Authenticate + get token |
| POST | `/api/logout` | Yes | `AuthController::logout` | Revoke current token |
| GET | `/api/user` | Yes | `AuthController::user` | Get current user profile |
| GET | `/api/todos` | Yes | `TodoController::index` | List todos (with ?filter) |
| POST | `/api/todos` | Yes | `TodoController::store` | Create a todo |
| GET | `/api/todos/{id}` | Yes | `TodoController::show` | Get single todo |
| PUT | `/api/todos/{id}` | Yes | `TodoController::update` | Update a todo |
| DELETE | `/api/todos/{id}` | Yes | `TodoController::destroy` | Delete a todo |
| PATCH | `/api/todos/{id}/toggle` | Yes | `TodoController::toggle` | Toggle completed status |

## Data Flow: Create Todo

```
1. User types "Buy milk" and clicks Add
2. TodoForm calls useTodos().addTodo("Buy milk")
3. useTodos() calls todosApi.createTodo({ title: "Buy milk" })
4. todos.ts sends POST /api/todos via Axios client
5. Axios interceptor attaches Bearer token from localStorage
6. Vite proxy forwards to http://localhost:8000/api/todos

7. Laravel receives the request
8. auth:sanctum middleware validates the token
9. StoreTodoRequest validates { title: "Buy milk" }
10. TodoController::store() calls $user->todos()->create()
11. Eloquent inserts row into 'todos' table
12. TodoResource transforms the model to JSON
13. Response: { "data": { "id": 1, "title": "Buy milk", "completed": false, ... } }

14. Frontend receives response
15. todos.ts unwraps the "data" envelope
16. useTodos() prepends the new todo to the list
17. TodoList re-renders with the new todo visible
```

## Authorization Flow

```
1. User2 tries GET /api/todos/5 (todo belongs to User1)
2. auth:sanctum middleware validates User2's token ✓
3. Route model binding finds Todo with id=5 ✓
4. TodoController calls Gate::authorize('view', $todo)
5. Laravel finds TodoPolicy and calls TodoPolicy::view(User2, $todo)
6. TodoPolicy checks: User2.id === $todo.user_id → FALSE
7. Laravel throws AuthorizationException → 403 Forbidden response
```
