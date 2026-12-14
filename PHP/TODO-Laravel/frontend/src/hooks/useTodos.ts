/**
 * @file useTodos.ts
 * @description Custom hook for managing todo list state and operations.
 *
 * This hook encapsulates all todo-related state and API calls:
 * - Fetching todos (with filter support)
 * - Creating, deleting, and toggling todos
 * - Loading and error states
 *
 * ARCHITECTURE:
 * The hook manages state internally using useState and useEffect.
 * Components that use this hook don't need to know about the API layer —
 * they just call addTodo(), removeTodo(), etc. and the hook handles
 * the API call and state update.
 *
 * This is the "hooks as state managers" pattern — an alternative to
 * Redux or Zustand for simpler apps. For a todo app, this is sufficient.
 */

import { useCallback, useEffect, useState } from 'react';
import * as todosApi from '../api/todos';
import type { Todo, TodoFilter } from '../types';

/**
 * Shape of the return value from useTodos().
 * Defined as a plain interface for clarity and testability.
 */
export interface UseTodosReturn {
  /** The current list of todos (filtered according to current filter) */
  todos: Todo[];

  /** The current filter setting */
  filter: TodoFilter;

  /** Whether an API call is in progress */
  loading: boolean;

  /** Error message if the last operation failed, null otherwise */
  error: string | null;

  /**
   * @brief Add a new todo with the given title.
   * @param title The todo text
   */
  addTodo: (title: string) => Promise<void>;

  /**
   * @brief Delete a todo by ID.
   * @param id The todo's unique identifier
   */
  removeTodo: (id: number) => Promise<void>;

  /**
   * @brief Toggle a todo's completed status.
   * @param id The todo's unique identifier
   */
  toggleTodo: (id: number) => Promise<void>;

  /**
   * @brief Change the filter and re-fetch todos.
   * @param filter The new filter value
   */
  setFilter: (filter: TodoFilter) => void;

  /**
   * @brief Force re-fetch todos from the API.
   * Useful after operations that might affect the list.
   */
  refreshTodos: () => Promise<void>;
}

/**
 * @brief Custom hook for managing the todo list.
 *
 * On mount, fetches all todos for the authenticated user.
 * When the filter changes, re-fetches with the new filter.
 *
 * Each mutation (add, remove, toggle) makes an API call and
 * optimistically updates the local state for instant UI feedback.
 *
 * @returns UseTodosReturn — todo list, state, and mutation functions
 */
export function useTodos(): UseTodosReturn {
  /** The list of todos currently displayed */
  const [todos, setTodos] = useState<Todo[]>([]);

  /** Current filter: 'all', 'active', or 'completed' */
  const [filter, setFilter] = useState<TodoFilter>('all');

  /** Whether we're loading data from the API */
  const [loading, setLoading] = useState(true);

  /** Error message from the last failed API call */
  const [error, setError] = useState<string | null>(null);

  /**
   * @brief Fetch todos from the API with the current filter.
   *
   * useCallback memoizes this function so it can be safely used
   * as a useEffect dependency without causing infinite loops.
   *
   * The function is recreated only when `filter` changes.
   */
  const refreshTodos = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      /** Call the API — returns Todo[] already unwrapped from the "data" envelope */
      const data = await todosApi.fetchTodos(filter);
      setTodos(data);
    } catch (err) {
      /**
       * Extract a human-readable error message.
       * Axios errors have a response.data.message from the Laravel backend.
       * If that's not available, fall back to the generic error message.
       */
      const message = err instanceof Error ? err.message : 'Failed to fetch todos';
      setError(message);
    } finally {
      /** Always stop loading, whether the request succeeded or failed */
      setLoading(false);
    }
  }, [filter]);

  /**
   * REACT CONCEPT — useEffect with dependency:
   * This effect runs:
   * 1. On initial mount (first render)
   * 2. Whenever `refreshTodos` changes (which changes when `filter` changes)
   *
   * So: when the user changes the filter, refreshTodos is recreated,
   * which triggers this effect, which calls refreshTodos, which fetches
   * the todos with the new filter.
   */
  useEffect(() => {
    refreshTodos();
  }, [refreshTodos]);

  /**
   * @brief Add a new todo.
   *
   * Makes an API call to create the todo, then adds the returned todo
   * (with server-generated id and timestamps) to the beginning of the list.
   *
   * We add to the beginning because the list is sorted by newest first
   * (the backend uses ->latest() which is ORDER BY created_at DESC).
   */
  const addTodo = useCallback(async (title: string) => {
    setError(null);

    try {
      const newTodo = await todosApi.createTodo({ title });

      /**
       * Prepend the new todo to the list.
       * (prevTodos) => [...] is the functional form of setState —
       * it ensures we're working with the latest state, even if
       * multiple state updates are batched.
       */
      setTodos((prevTodos) => [newTodo, ...prevTodos]);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to create todo';
      setError(message);
    }
  }, []);

  /**
   * @brief Delete a todo from the list.
   *
   * Optimistic update: removes the todo from local state immediately,
   * then makes the API call. If the API call fails, we re-fetch to
   * restore the correct state.
   */
  const removeTodo = useCallback(async (id: number) => {
    setError(null);

    /** Optimistic update: remove from UI immediately */
    setTodos((prevTodos) => prevTodos.filter((todo) => todo.id !== id));

    try {
      await todosApi.deleteTodo(id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to delete todo';
      setError(message);
      /** Re-fetch to restore correct state after failed deletion */
      await refreshTodos();
    }
  }, [refreshTodos]);

  /**
   * @brief Toggle a todo's completed status.
   *
   * Optimistic update: toggles the local state immediately for instant
   * UI feedback, then syncs with the API. On failure, re-fetches.
   */
  const toggleTodo = useCallback(async (id: number) => {
    setError(null);

    /**
     * Optimistic update: flip the completed flag locally.
     * map() creates a new array with the toggled todo replaced.
     */
    setTodos((prevTodos) =>
      prevTodos.map((todo) =>
        todo.id === id ? { ...todo, completed: !todo.completed } : todo
      )
    );

    try {
      await todosApi.toggleTodo(id);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Failed to toggle todo';
      setError(message);
      /** Re-fetch to restore correct state after failed toggle */
      await refreshTodos();
    }
  }, [refreshTodos]);

  return {
    todos,
    filter,
    loading,
    error,
    addTodo,
    removeTodo,
    toggleTodo,
    setFilter,
    refreshTodos,
  };
}
