# Tests

## How to Run Tests

### Backend (PHPUnit)

```bash
cd /Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend

# Run all tests
php artisan test

# Run only auth tests
php artisan test --filter=AuthTest

# Run only todo tests
php artisan test --filter=TodoTest

# Run only unit tests
php artisan test --filter=TodoModelTest

# Run with verbose output
php artisan test --verbose

# Run with code coverage (requires Xdebug or PCOV)
php artisan test --coverage
```

### Frontend (Vitest)

```bash
cd /Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend

# Ensure correct Node.js version
nvm use 20.19.6

# Run all tests once
npx vitest run

# Run tests in watch mode (re-runs on file changes)
npx vitest

# Run with coverage
npx vitest run --coverage

# Run specific test file
npx vitest run tests/unit/components/TodoItem.test.tsx
```

## Backend Test Files

### Feature Tests (Full HTTP Request Lifecycle)

| File | Tests | Description |
|------|-------|-------------|
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/tests/Feature/AuthTest.php` | 7 | Registration (valid, missing fields, duplicate email), login (correct, wrong password, nonexistent email), logout, user profile, unauthenticated 401 |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/tests/Feature/TodoTest.php` | 18 | CRUD (create, list, view, update, delete), toggle completion, filtering (all/active/completed), authorization (cannot access other user's todos) |

### Unit Tests (Isolated Model Logic)

| File | Tests | Description |
|------|-------|-------------|
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/tests/Unit/TodoModelTest.php` | 4 | Todo-User relationship, boolean cast, active scope, completed scope |

**Total: 29 backend tests**

## Frontend Test Files

### Component Tests (Vitest + Testing Library)

| File | Tests | Description |
|------|-------|-------------|
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/tests/unit/components/TodoItem.test.tsx` | 7 | Title rendering, checkbox checked/unchecked, onToggle callback, onDelete callback, completed CSS class |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/tests/unit/components/FilterBar.test.tsx` | 6 | Three buttons rendered, active filter highlighting, onChange callback, aria-pressed accessibility |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/tests/unit/components/TodoForm.test.tsx` | 5 | Input and button rendering, onAdd callback, input clearing, empty submit prevention, disabled button |

**Total: 18 frontend tests**

## Test Patterns Used

### Factory Functions (Both Backend and Frontend)

Every test creates fresh data using factory functions:

**Backend (PHP):**
```php
$user = User::factory()->create();
$todo = Todo::factory()->for($user)->completed()->create();
```

**Frontend (TypeScript):**
```typescript
function createTodo(overrides: Partial<Todo> = {}): Todo {
  return { id: 1, title: 'Test', completed: false, ...overrides };
}
```

### Behavior-Driven Test Names

All tests are named to describe BEHAVIOR, not implementation:
- `test_user_can_create_todo` (not `test_store_method`)
- `test_user_cannot_view_other_users_todo` (not `test_policy_returns_false`)
- `renders todo title correctly` (not `test_render`)
- `calls onToggle when checkbox is clicked` (not `test_onChange`)

### RefreshDatabase Trait (Backend)

Every backend test class uses `use RefreshDatabase;` which:
1. Runs all migrations before the first test
2. Wraps each test in a database transaction
3. Rolls back after each test for a clean slate

This ensures tests are independent and can run in any order.

### actingAs vs withToken (Backend Auth)

- `actingAs($user, 'sanctum')`: Quick authentication for most tests — doesn't create a real token
- `withToken($token)`: Creates a real Sanctum token — needed for logout test (which calls `currentAccessToken()`)

## Configuration Files

| File | Purpose |
|------|---------|
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/backend/phpunit.xml` | PHPUnit configuration (test directories, environment variables) |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/vitest.config.ts` | Vitest configuration (jsdom environment, setup file, globals) |
| `/Users/mprinc/data/development/lab-zontik/PHP/TODO-Laravel/frontend/tests/setup.ts` | Vitest setup — loads @testing-library/jest-dom matchers |
