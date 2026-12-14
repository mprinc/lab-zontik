/**
 * @file index.ts
 * @description Generic domain interfaces for the TODO application.
 *
 * These interfaces are intentionally FRAMEWORK-AGNOSTIC — they don't import
 * React or any UI library. This makes them reusable in:
 * - API service layer (src/api/)
 * - React hooks (src/hooks/)
 * - React components (src/components/)
 * - Tests (no React dependency needed to test data shapes)
 *
 * This follows the project convention of using generic interfaces
 * rather than framework-specific types.
 *
 * These types mirror the JSON responses from the Laravel backend.
 * The backend's TodoResource (app/Http/Resources/TodoResource.php)
 * defines the exact shape of the JSON data — these TypeScript interfaces
 * must match that shape exactly.
 */

// ============================================================
// Domain Models
// ============================================================

/**
 * A single todo item as returned by the API.
 *
 * Corresponds to the Laravel Todo model (app/Models/Todo.php)
 * serialized through TodoResource (app/Http/Resources/TodoResource.php).
 */
export interface Todo {
  /** Unique identifier assigned by the database (auto-increment) */
  id: number;

  /** The todo text/description (max 255 characters) */
  title: string;

  /** Whether this todo has been marked as completed */
  completed: boolean;

  /** ISO-8601 timestamp when the todo was created (e.g., "2024-01-15T10:30:00.000000Z") */
  created_at: string;

  /** ISO-8601 timestamp when the todo was last modified */
  updated_at: string;
}

/**
 * Authenticated user information as returned by the API.
 *
 * Corresponds to the Laravel User model (app/Models/User.php).
 * The 'password' and 'remember_token' fields are hidden by the model
 * (#[Hidden]) and never included in API responses.
 */
export interface User {
  /** Unique user identifier (auto-increment) */
  id: number;

  /** User's display name */
  name: string;

  /** User's email address (unique across all users) */
  email: string;
}

// ============================================================
// API Request Types (data we SEND to the backend)
// ============================================================

/**
 * Data required to create a new todo.
 * Sent as the request body to POST /api/todos.
 *
 * Validated by StoreTodoRequest (app/Http/Requests/StoreTodoRequest.php).
 */
export interface CreateTodoData {
  /** The todo text (required, max 255 characters) */
  title: string;
}

/**
 * Data for updating an existing todo (all fields optional).
 * Sent as the request body to PUT /api/todos/{id}.
 *
 * Validated by UpdateTodoRequest (app/Http/Requests/UpdateTodoRequest.php).
 */
export interface UpdateTodoData {
  /** New title text (optional) */
  title?: string;

  /** New completion status (optional) */
  completed?: boolean;
}

/**
 * Data required to register a new user account.
 * Sent as the request body to POST /api/register.
 *
 * Validated by RegisterRequest (app/Http/Requests/RegisterRequest.php).
 */
export interface RegisterData {
  /** User's display name */
  name: string;

  /** User's email address */
  email: string;

  /** Password (minimum 8 characters) */
  password: string;

  /** Must match the password field (Laravel's 'confirmed' rule) */
  password_confirmation: string;
}

/**
 * Data required to log in.
 * Sent as the request body to POST /api/login.
 *
 * Validated by LoginRequest (app/Http/Requests/LoginRequest.php).
 */
export interface LoginData {
  /** User's email address */
  email: string;

  /** User's password */
  password: string;
}

// ============================================================
// API Response Types (data we RECEIVE from the backend)
// ============================================================

/**
 * Response shape for authentication endpoints (register and login).
 * Both POST /api/register and POST /api/login return this shape.
 */
export interface AuthResponse {
  /** The authenticated user's profile data */
  user: User;

  /** Bearer token for subsequent API calls (store in localStorage) */
  token: string;
}

/**
 * Response shape for a single todo wrapped in a resource.
 * Laravel's API Resources wrap data in a "data" key.
 *
 * Example: { "data": { "id": 1, "title": "Buy milk", ... } }
 */
export interface TodoResponse {
  /** The todo data */
  data: Todo;
}

/**
 * Response shape for a list of todos wrapped in a resource collection.
 * Laravel's API Resources wrap collections in a "data" key.
 *
 * Example: { "data": [{ "id": 1, ... }, { "id": 2, ... }] }
 */
export interface TodoListResponse {
  /** Array of todo items */
  data: Todo[];
}

/**
 * Possible filter values for the todo list.
 * Corresponds to the ?filter query parameter in GET /api/todos.
 * - 'all': show all todos (default)
 * - 'active': show only uncompleted todos (completed = false)
 * - 'completed': show only completed todos (completed = true)
 */
export type TodoFilter = 'all' | 'active' | 'completed';

/**
 * Shape of a validation error response from the Laravel backend.
 * Returned with HTTP 422 when request validation fails.
 *
 * Laravel automatically generates this response when a FormRequest's
 * rules are not satisfied.
 *
 * Example:
 * {
 *   "message": "The title field is required.",
 *   "errors": { "title": ["The title field is required."] }
 * }
 */
export interface ApiValidationError {
  /** Human-readable summary of the first validation error */
  message: string;

  /** Field-level validation errors — each field maps to an array of error messages */
  errors: Record<string, string[]>;
}
