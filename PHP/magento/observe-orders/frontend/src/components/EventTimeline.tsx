/**
 * @file EventTimeline.tsx
 * @description Component that renders a chronological timeline of purchase events
 * for a single user. The timeline is collapsible (expandable/collapsible) so
 * the UI stays compact when many users are displayed simultaneously.
 */

import { useState } from "react";
import type { PurchaseEvent } from "../types";

// ---------------------------------------------------------------------------
// Props interface
// ---------------------------------------------------------------------------

/**
 * Props accepted by the EventTimeline component.
 */
interface EventTimelineProps {
  /** Array of purchase events to display, expected to be pre-sorted chronologically */
  events: PurchaseEvent[];
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

/**
 * Format an ISO-8601 timestamp into a human-friendly date/time string.
 *
 * @param iso - The ISO-8601 date string to format.
 * @returns A locale-formatted date/time string, or the raw input if parsing fails.
 */
function formatTimestamp(iso: string): string {
  try {
    return new Date(iso).toLocaleString();
  } catch {
    return iso;
  }
}

/**
 * Map an event type slug to a user-friendly display label.
 *
 * @param eventType - The raw event type string (e.g. "order_placed").
 * @returns A formatted label (e.g. "Order Placed").
 */
function eventTypeLabel(eventType: string): string {
  return eventType
    .replace(/_/g, " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * EventTimeline displays a collapsible list of purchase events in
 * chronological order for a single user.
 *
 * - Collapsed state shows only the event count.
 * - Expanded state shows each event's type, timestamp, and optional order details.
 */
export default function EventTimeline({ events }: EventTimelineProps) {
  /** Whether the timeline section is currently expanded */
  const [isExpanded, setIsExpanded] = useState(false);

  /* Nothing to render when there are no events */
  if (events.length === 0) {
    return <p className="event-timeline__empty">No events recorded.</p>;
  }

  return (
    <div className="event-timeline">
      {/* Toggle button to expand / collapse the event list */}
      <button
        className="event-timeline__toggle"
        onClick={() => setIsExpanded((prev) => !prev)}
        aria-expanded={isExpanded}
      >
        {isExpanded ? "Hide" : "Show"} Events ({events.length})
      </button>

      {/* Expanded event list */}
      {isExpanded && (
        <ul className="event-timeline__list">
          {events.map((event) => (
            <li key={event.id} className="event-timeline__item">
              {/* Event type badge */}
              <span className="event-timeline__type">
                {eventTypeLabel(event.eventType)}
              </span>

              {/* Timestamp */}
              <span className="event-timeline__time">
                {formatTimestamp(event.timestamp)}
              </span>

              {/* Optional order details */}
              {event.orderId && (
                <span className="event-timeline__order">
                  Order #{event.orderId}
                  {event.orderTotal != null && (
                    <> &mdash; ${event.orderTotal.toFixed(2)}</>
                  )}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
