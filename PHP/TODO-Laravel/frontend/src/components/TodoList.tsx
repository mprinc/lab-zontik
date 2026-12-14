/**
 * @file TodoList.tsx
 * @description Main todo list component that combines form, filter, and items.
 *
 * This is the central "container" component for the todo feature.
 * It uses the useTodos() hook to manage state and passes data/callbacks
 * down to presentational child components.
 *
 * Component hierarchy:
 *   TodoList (this file — manages state)
 *   ├── TodoForm (input for new todos)
 *   ├── FilterBar (All/Active/Completed buttons)
 *   └── TodoItem[] (individual todo items)
 */

import { useTodos } from '../hooks/useTodos';
import { TodoForm } from './TodoForm';
import { TodoItem } from './TodoItem';
import { FilterBar } from './FilterBar';

/**
 * @brief Main todo list with form, filters, and items.
 *
 * This component orchestrates the todo feature:
 * 1. TodoForm at the top for adding new todos
 * 2. FilterBar for switching between All/Active/Completed
 * 3. List of TodoItem components for each todo
 * 4. Loading and error states
 * 5. Empty state when no todos match the filter
 *
 * @returns The complete todo list UI
 */
export function TodoList() {
  /**
   * useTodos() hook provides all state and operations.
   * Destructuring extracts the specific values and functions we need.
   */
  const {
    todos,
    filter,
    loading,
    error,
    addTodo,
    removeTodo,
    toggleTodo,
    setFilter,
  } = useTodos();

  return (
    <div className="todo-list-container">
      {/* New todo input form */}
      <TodoForm onAdd={addTodo} />

      {/* Filter buttons: All / Active / Completed */}
      <FilterBar current={filter} onChange={setFilter} />

      {/* Error message from failed API calls */}
      {error && <div className="error-message">{error}</div>}

      {/* Loading indicator while fetching todos */}
      {loading ? (
        <div className="loading">Loading todos...</div>
      ) : todos.length === 0 ? (
        /**
         * Empty state — shown when no todos match the current filter.
         * Different messages for "no todos at all" vs "no matching todos".
         */
        <div className="empty-state">
          {filter === 'all'
            ? 'No todos yet. Add one above!'
            : `No ${filter} todos.`}
        </div>
      ) : (
        /**
         * Todo list — renders one TodoItem per todo.
         *
         * REACT CONCEPT — key prop:
         * When rendering a list, each item needs a unique "key" prop.
         * React uses keys to efficiently update the DOM — it can tell
         * which items were added, removed, or moved.
         * Using the todo's database ID is ideal (stable and unique).
         */
        <ul className="todo-list">
          {todos.map((todo) => (
            <TodoItem
              key={todo.id}
              todo={todo}
              onToggle={toggleTodo}
              onDelete={removeTodo}
            />
          ))}
        </ul>
      )}

      {/* Todo count summary */}
      {!loading && todos.length > 0 && (
        <div className="todo-count">
          {todos.length} {todos.length === 1 ? 'item' : 'items'}
        </div>
      )}
    </div>
  );
}
