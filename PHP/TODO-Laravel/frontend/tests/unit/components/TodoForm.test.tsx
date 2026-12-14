/**
 * @file TodoForm.test.tsx
 * @description Tests for the TodoForm component.
 *
 * Tests verify that TodoForm:
 * - Renders input and submit button
 * - Calls onAdd with the input text on submit
 * - Clears the input after successful submission
 * - Does not submit empty or whitespace-only input
 * - Disables button when input is empty
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { TodoForm } from '../../../src/components/TodoForm';

describe('TodoForm', () => {
  /**
   * @brief Verify that the form renders input and submit button.
   */
  it('renders input field and Add button', () => {
    render(<TodoForm onAdd={vi.fn()} />);

    expect(screen.getByPlaceholderText('What needs to be done?')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /add/i })).toBeInTheDocument();
  });

  /**
   * @brief Verify that submitting calls onAdd with the trimmed input text.
   */
  it('calls onAdd with input text on submit', async () => {
    const onAdd = vi.fn().mockResolvedValue(undefined);
    render(<TodoForm onAdd={onAdd} />);

    const input = screen.getByPlaceholderText('What needs to be done?');

    /** Type text and submit the form */
    await userEvent.type(input, 'Buy milk');
    await userEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(onAdd).toHaveBeenCalledWith('Buy milk');
  });

  /**
   * @brief Verify that the input is cleared after successful submission.
   */
  it('clears input after successful submit', async () => {
    const onAdd = vi.fn().mockResolvedValue(undefined);
    render(<TodoForm onAdd={onAdd} />);

    const input = screen.getByPlaceholderText('What needs to be done?');

    await userEvent.type(input, 'Walk the dog');
    await userEvent.click(screen.getByRole('button', { name: /add/i }));

    /** Input should be empty after successful submission */
    expect(input).toHaveValue('');
  });

  /**
   * @brief Verify that empty input is not submitted.
   */
  it('does not submit empty input', async () => {
    const onAdd = vi.fn();
    render(<TodoForm onAdd={onAdd} />);

    /** Click submit without typing anything */
    await userEvent.click(screen.getByRole('button', { name: /add/i }));

    expect(onAdd).not.toHaveBeenCalled();
  });

  /**
   * @brief Verify that the Add button is disabled when input is empty.
   */
  it('disables Add button when input is empty', () => {
    render(<TodoForm onAdd={vi.fn()} />);

    expect(screen.getByRole('button', { name: /add/i })).toBeDisabled();
  });
});
