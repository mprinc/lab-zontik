/**
 * @file TodoForm.tsx
 * @description Input form for creating new todos.
 *
 * A simple form with a text input and submit button.
 * Clears the input after successful submission.
 */

import { useState } from 'react';
import type { FormEvent } from 'react';

/** Props for the TodoForm component */
interface TodoFormProps {
  /**
   * @brief Callback function called when the user submits a new todo.
   * @param title The todo text entered by the user
   */
  onAdd: (title: string) => Promise<void>;
}

/**
 * @brief Form for adding new todos.
 *
 * Manages its own input state. On submit:
 * 1. Trims the input (removes leading/trailing whitespace)
 * 2. Calls the onAdd callback with the trimmed text
 * 3. Clears the input field
 *
 * @param props.onAdd Callback to create the todo (usually useTodos().addTodo)
 * @returns The form JSX
 */
export function TodoForm({ onAdd }: TodoFormProps) {
  /** The current text in the input field */
  const [title, setTitle] = useState('');

  /** Whether the form is currently submitting (prevents double-submit) */
  const [submitting, setSubmitting] = useState(false);

  /**
   * @brief Handle form submission.
   *
   * Validates that the input is not empty (after trimming whitespace),
   * calls the onAdd callback, then clears the input.
   *
   * @param e The form submit event
   */
  const handleSubmit = async (e: FormEvent) => {
    /** Prevent the browser from refreshing the page */
    e.preventDefault();

    /** Trim whitespace and validate — don't submit empty todos */
    const trimmedTitle = title.trim();
    if (!trimmedTitle) return;

    setSubmitting(true);

    try {
      await onAdd(trimmedTitle);
      /** Clear the input only on success — keep the text if creation failed */
      setTitle('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="todo-form">
      <input
        type="text"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        placeholder="What needs to be done?"
        className="todo-input"
        disabled={submitting}
        autoFocus
      />
      <button type="submit" className="btn btn-primary" disabled={submitting || !title.trim()}>
        {submitting ? 'Adding...' : 'Add'}
      </button>
    </form>
  );
}
