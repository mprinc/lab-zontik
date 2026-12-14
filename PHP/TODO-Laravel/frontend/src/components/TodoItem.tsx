/**
 * @file TodoItem.tsx
 * @description Single todo item component with checkbox, title, and delete button.
 *
 * This is a "presentational" component — it receives data and callbacks
 * via props and doesn't manage any state or API calls itself.
 * The parent component (TodoList) provides the data and handlers.
 */

import type { Todo } from '../types';

/** Props for the TodoItem component */
interface TodoItemProps {
  /** The todo data to display */
  todo: Todo;

  /**
   * @brief Callback when the user clicks the checkbox to toggle completion.
   * @param id The todo's unique identifier
   */
  onToggle: (id: number) => Promise<void>;

  /**
   * @brief Callback when the user clicks the delete button.
   * @param id The todo's unique identifier
   */
  onDelete: (id: number) => Promise<void>;
}

/**
 * @brief Render a single todo item with toggle and delete actions.
 *
 * Visual states:
 * - Uncompleted: normal text, unchecked checkbox
 * - Completed: strikethrough text, checked checkbox
 *
 * @param props.todo The todo data
 * @param props.onToggle Toggle callback
 * @param props.onDelete Delete callback
 * @returns The todo item JSX
 */
export function TodoItem({ todo, onToggle, onDelete }: TodoItemProps) {
  return (
    <li className={`todo-item ${todo.completed ? 'completed' : ''}`}>
      {/* Checkbox for toggling completion status */}
      <label className="todo-checkbox-label">
        <input
          type="checkbox"
          checked={todo.completed}
          onChange={() => onToggle(todo.id)}
          className="todo-checkbox"
          aria-label={`Mark "${todo.title}" as ${todo.completed ? 'incomplete' : 'complete'}`}
        />

        {/* Todo title — has strikethrough style when completed (via CSS) */}
        <span className="todo-title">{todo.title}</span>
      </label>

      {/* Delete button */}
      <button
        onClick={() => onDelete(todo.id)}
        className="btn btn-delete"
        aria-label={`Delete "${todo.title}"`}
      >
        &times;
      </button>
    </li>
  );
}
