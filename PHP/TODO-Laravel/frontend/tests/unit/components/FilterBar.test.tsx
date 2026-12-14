/**
 * @file FilterBar.test.tsx
 * @description Tests for the FilterBar component.
 *
 * Tests verify that FilterBar:
 * - Renders all three filter buttons (All, Active, Completed)
 * - Highlights the currently active filter
 * - Calls onChange when a filter button is clicked
 */

import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { FilterBar } from '../../../src/components/FilterBar';

describe('FilterBar', () => {
  /**
   * @brief Verify that all three filter buttons are rendered.
   */
  it('renders all three filter buttons', () => {
    render(<FilterBar current="all" onChange={vi.fn()} />);

    expect(screen.getByText('All')).toBeInTheDocument();
    expect(screen.getByText('Active')).toBeInTheDocument();
    expect(screen.getByText('Completed')).toBeInTheDocument();
  });

  /**
   * @brief Verify that the active filter button has the 'active' CSS class.
   *
   * When current="active", the "Active" button should have the 'active' class.
   * The other buttons should not.
   */
  it('highlights the active filter button', () => {
    render(<FilterBar current="active" onChange={vi.fn()} />);

    /** The "Active" button should have the 'active' class */
    expect(screen.getByText('Active')).toHaveClass('active');

    /** The other buttons should NOT have the 'active' class */
    expect(screen.getByText('All')).not.toHaveClass('active');
    expect(screen.getByText('Completed')).not.toHaveClass('active');
  });

  /**
   * @brief Verify that the "All" filter is highlighted when current="all".
   */
  it('highlights the All filter when selected', () => {
    render(<FilterBar current="all" onChange={vi.fn()} />);

    expect(screen.getByText('All')).toHaveClass('active');
    expect(screen.getByText('Active')).not.toHaveClass('active');
    expect(screen.getByText('Completed')).not.toHaveClass('active');
  });

  /**
   * @brief Verify that clicking a filter button calls onChange with the filter value.
   */
  it('calls onChange with the correct filter when clicked', async () => {
    const onChange = vi.fn();
    render(<FilterBar current="all" onChange={onChange} />);

    /** Click the "Active" button */
    await userEvent.click(screen.getByText('Active'));

    /** onChange should be called with the 'active' filter value */
    expect(onChange).toHaveBeenCalledWith('active');
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  /**
   * @brief Verify that clicking "Completed" calls onChange with 'completed'.
   */
  it('calls onChange with completed when Completed button is clicked', async () => {
    const onChange = vi.fn();
    render(<FilterBar current="all" onChange={onChange} />);

    await userEvent.click(screen.getByText('Completed'));

    expect(onChange).toHaveBeenCalledWith('completed');
  });

  /**
   * @brief Verify that filter buttons have aria-pressed for accessibility.
   */
  it('sets aria-pressed on the active filter button', () => {
    render(<FilterBar current="completed" onChange={vi.fn()} />);

    expect(screen.getByText('Completed')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('All')).toHaveAttribute('aria-pressed', 'false');
    expect(screen.getByText('Active')).toHaveAttribute('aria-pressed', 'false');
  });
});
