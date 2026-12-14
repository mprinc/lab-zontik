/**
 * @file todos.ts
 * @description API functions for todo CRUD operations.
 *
 * This module provides pure async functions for managing todos.
 * It has NO React imports — it's a framework-agnostic service layer.
 *
 * All functions require authentication (Bearer token). The token is
 * automatically attached by the Axios interceptor in client.ts.
 *
 * The Laravel backend wraps responses in a "data" key (Laravel API Resources):
 * - Single todo: { "data": { "id": 1, "title": "...", ... } }
 * - Todo list:   { "data": [{ "id": 1, ... }, { "id": 2, ... }] }
 *
 * These functions unwrap the "data" envelope and return the inner content.
 */

import client from './client';
import type { CreateTodoData, Todo, TodoFilter, TodoListResponse, TodoResponse, UpdateTodoData } from '../types';

/**
 * @brief Fetch all todos for the authenticated user, optionally filtered.
 *
 * Sends a GET request to /api/todos with optional ?filter query parameter.
 * The backend (TodoController::index) returns only the current user's todos,
 * applying the filter if specified.
 *
 * @param filter Which todos to show: 'all' | 'active' | 'completed' (default: 'all')
 * @returns Array of todo items matching the filter
 * @throws AxiosError with 401 if not authenticated
 */
export async function fetchTodos(filter: TodoFilter = 'all'): Promise<Todo[]> {
  /**
   * { params: { filter } } tells Axios to append ?filter=active (or whatever)
   * as a query parameter. Axios serializes the params object into URL query string.
   *
   * The backend reads this with $request->query('filter', 'all').
   */
  const response = await client.get<TodoListResponse>('/todos', {
    params: { filter },
  });

  /** Unwrap the "data" envelope — return the array of todos directly */
  return response.data.data;
}

/**
 * @brief Create a new todo.
 *
 * Sends a POST request to /api/todos with the todo title.
 * The backend (TodoController::store) creates the todo and assigns it
 * to the authenticated user.
 *
 * @param data The todo data to create (just { title: "..." })
 * @returns The newly created todo (with id, timestamps, etc.)
 * @throws AxiosError with 422 if validation fails (e.g., missing title)
 * @throws AxiosError with 401 if not authenticated
 */
export async function createTodo(data: CreateTodoData): Promise<Todo> {
  const response = await client.post<TodoResponse>('/todos', data);

  /** Unwrap the "data" envelope */
  return response.data.data;
}

/**
 * @brief Update an existing todo's title and/or completed status.
 *
 * Sends a PUT request to /api/todos/{id} with the fields to update.
 * The backend (TodoController::update) checks ownership via TodoPolicy
 * and updates only the provided fields.
 *
 * @param id The todo's unique identifier
 * @param data Fields to update (title and/or completed — both optional)
 * @returns The updated todo
 * @throws AxiosError with 403 if the todo belongs to another user
 * @throws AxiosError with 404 if the todo doesn't exist
 */
export async function updateTodo(id: number, data: UpdateTodoData): Promise<Todo> {
  const response = await client.put<TodoResponse>(`/todos/${id}`, data);
  return response.data.data;
}

/**
 * @brief Delete a todo by ID.
 *
 * Sends a DELETE request to /api/todos/{id}.
 * The backend (TodoController::destroy) checks ownership via TodoPolicy
 * and permanently removes the todo from the database.
 *
 * @param id The todo's unique identifier
 * @throws AxiosError with 403 if the todo belongs to another user
 * @throws AxiosError with 404 if the todo doesn't exist
 */
export async function deleteTodo(id: number): Promise<void> {
  /**
   * DELETE requests return HTTP 204 (No Content) — there's no response body.
   * We don't need to return anything.
   */
  await client.delete(`/todos/${id}`);
}

/**
 * @brief Toggle the completed status of a todo.
 *
 * Sends a PATCH request to /api/todos/{id}/toggle.
 * The backend (TodoController::toggle) flips the completed boolean
 * (true → false, false → true) and returns the updated todo.
 *
 * This is a convenience endpoint — you could achieve the same with updateTodo,
 * but toggle is simpler for the frontend (no need to track current state).
 *
 * @param id The todo's unique identifier
 * @returns The updated todo with toggled completed status
 * @throws AxiosError with 403 if the todo belongs to another user
 */
export async function toggleTodo(id: number): Promise<Todo> {
  const response = await client.patch<TodoResponse>(`/todos/${id}/toggle`);
  return response.data.data;
}
