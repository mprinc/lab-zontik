/**
 * @file FilterBar.tsx
 * @description Filter buttons for switching between All/Active/Completed views.
 *
 * This is a presentational component that renders three filter buttons.
 * The currently active filter is visually highlighted.
 */

import type { TodoFilter } from '../types';

/** Props for the FilterBar component */
interface FilterBarProps {
  /** The currently active filter */
  current: TodoFilter;

  /**
   * @brief Callback when the user clicks a filter button.
   * @param filter The selected filter value
   */
  onChange: (filter: TodoFilter) => void;
}

/**
 * All available filter options with their display labels.
 * Defined as a constant array outside the component to avoid
 * recreating it on every render.
 *
 * Using 'as const' makes TypeScript infer the literal types
 * instead of generic 'string', which ensures type safety.
 */
const FILTERS: { value: TodoFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
];

/**
 * @brief Filter buttons for the todo list.
 *
 * Renders a horizontal row of buttons. The active filter button
 * gets an 'active' CSS class for visual distinction.
 *
 * @param props.current The currently selected filter
 * @param props.onChange Callback when a filter is clicked
 * @returns The filter bar JSX
 */
export function FilterBar({ current, onChange }: FilterBarProps) {
  return (
    <div className="filter-bar" role="group" aria-label="Todo filters">
      {FILTERS.map(({ value, label }) => (
        <button
          key={value}
          onClick={() => onChange(value)}
          className={`btn btn-filter ${current === value ? 'active' : ''}`}
          aria-pressed={current === value}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
