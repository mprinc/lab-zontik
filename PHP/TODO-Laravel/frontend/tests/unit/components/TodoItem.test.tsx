/**
 * @file TodoItem.test.tsx
 * @description Tests for the TodoItem component.
 *
 * Tests verify that TodoItem:
 * - Renders the todo title correctly
 * - Shows checkbox as checked when completed
 * - Calls onToggle when checkbox is clicked
 * - Calls onDelete when delete button is clicked
 * - Applies completed CSS class when todo is completed
 *
 * TESTING APPROACH:
 * We test BEHAVIOR, not implementation. We don't check internal state —
 * we check what the user sees and what happens when they interact.
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TodoItem } from '../../../src/components/TodoItem';
import type { Todo } from '../../../src/types';

/**
 * Factory function for creating test todo fixtures.
 * Each call returns a fresh Todo object with default values
 * that can be overridden via the partial parameter.
 *
 * This follows the testing instruction's recommendation of
 * factory functions for fresh state in every test.
 */
function createTodo(overrides: Partial<Todo> = {}): Todo {
  return {
    id: 1,
    title: 'Test todo',
    completed: false,
    created_at: '2024-01-15T10:00:00.000000Z',
    updated_at: '2024-01-15T10:00:00.000000Z',
    ...overrides,
  };
}

describe('TodoItem', () => {
  /**
   * @brief Verify that the todo title is rendered in the DOM.
   */
  it('renders todo title correctly', () => {
    const todo = createTodo({ title: 'Buy groceries' });

    /**
     * render() mounts the component into the jsdom environment.
     * screen.getByText() finds an element containing the specified text.
     * toBeInTheDocument() is a jest-dom matcher that checks the element exists.
     */
    render(
      <TodoItem todo={todo} onToggle={vi.fn()} onDelete={vi.fn()} />
    );

    expect(screen.getByText('Buy groceries')).toBeInTheDocument();
  });

  /**
   * @brief Verify that the checkbox reflects the completed status.
   *
   * When todo.completed is true, the checkbox should be checked.
   * When false, it should be unchecked.
   */
  it('shows checkbox as checked when todo is completed', () => {
    const completedTodo = createTodo({ completed: true });

    render(
      <TodoItem todo={completedTodo} onToggle={vi.fn()} onDelete={vi.fn()} />
    );

    /**
     * getByRole('checkbox') finds the input[type="checkbox"] element.
     * toBeChecked() is a jest-dom matcher for checked state.
     */
    expect(screen.getByRole('checkbox')).toBeChecked();
  });

  it('shows checkbox as unchecked when todo is not completed', () => {
    const activeTodo = createTodo({ completed: false });

    render(
      <TodoItem todo={activeTodo} onToggle={vi.fn()} onDelete={vi.fn()} />
    );

    expect(screen.getByRole('checkbox')).not.toBeChecked();
  });

  /**
   * @brief Verify that clicking the checkbox calls onToggle with the todo ID.
   *
   * vi.fn() creates a mock function (like jest.fn()) that records calls.
   * We can then assert it was called with the correct arguments.
   */
  it('calls onToggle when checkbox is clicked', async () => {
    const onToggle = vi.fn();
    const todo = createTodo({ id: 42 });

    render(
      <TodoItem todo={todo} onToggle={onToggle} onDelete={vi.fn()} />
    );

    /**
     * userEvent.click() simulates a real user click event.
     * It's more realistic than fireEvent.click() because it
     * triggers the full event chain (mousedown, mouseup, click).
     */
    await userEvent.click(screen.getByRole('checkbox'));

    expect(onToggle).toHaveBeenCalledWith(42);
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  /**
   * @brief Verify that clicking the delete button calls onDelete with the todo ID.
   */
  it('calls onDelete when delete button is clicked', async () => {
    const onDelete = vi.fn();
    const todo = createTodo({ id: 7, title: 'Walk the dog' });

    render(
      <TodoItem todo={todo} onToggle={vi.fn()} onDelete={onDelete} />
    );

    /**
     * getByRole('button', { name: /delete/i }) finds a button whose
     * accessible name matches the regex /delete/i (case-insensitive).
     * The aria-label on the delete button includes "Delete".
     */
    await userEvent.click(screen.getByRole('button', { name: /delete/i }));

    expect(onDelete).toHaveBeenCalledWith(7);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  /**
   * @brief Verify that completed todos have the 'completed' CSS class.
   *
   * The CSS applies strikethrough text via .todo-item.completed .todo-title.
   * We verify the class is applied so the visual style works.
   */
  it('applies completed CSS class when todo is completed', () => {
    const completedTodo = createTodo({ completed: true });

    const { container } = render(
      <TodoItem todo={completedTodo} onToggle={vi.fn()} onDelete={vi.fn()} />
    );

    /**
     * container.querySelector('.todo-item') gets the root <li> element.
     * We check it has the 'completed' class.
     */
    const item = container.querySelector('.todo-item');
    expect(item).toHaveClass('completed');
  });

  it('does not apply completed CSS class when todo is active', () => {
    const activeTodo = createTodo({ completed: false });

    const { container } = render(
      <TodoItem todo={activeTodo} onToggle={vi.fn()} onDelete={vi.fn()} />
    );

    const item = container.querySelector('.todo-item');
    expect(item).not.toHaveClass('completed');
  });
});
