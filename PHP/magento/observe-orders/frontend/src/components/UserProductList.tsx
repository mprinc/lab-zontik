/**
 * @file UserProductList.tsx
 * @description Main data-fetching component that loads all users with their
 * purchased products and events from KnAllEdge, manages loading/error state,
 * and renders a list of UserCard components.
 *
 * This component owns the top-level application state for the user listing
 * and uses plain React hooks (useState + useEffect) instead of any external
 * state management library.
 */

import { useEffect, useState } from "react";
import type { UserWithProducts } from "../types";
import { fetchUsersWithProducts } from "../services/knalledge";
import UserCard from "./UserCard";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * UserProductList is the main page-level component.
 *
 * Lifecycle:
 *   1. On mount, kicks off an async fetch for all users with products.
 *   2. While loading, displays a spinner/message.
 *   3. On error, displays the error message with a retry button.
 *   4. On success, renders a UserCard for each user.
 */
export default function UserProductList() {
  /** Array of aggregated user data once loaded */
  const [users, setUsers] = useState<UserWithProducts[]>([]);

  /** Whether the initial data fetch is in progress */
  const [loading, setLoading] = useState<boolean>(true);

  /** Error message string, or null if no error has occurred */
  const [error, setError] = useState<string | null>(null);

  /**
   * loadData performs the async fetch and updates component state.
   * Extracted as a named function so it can be called both on mount
   * and when the user clicks the "Retry" button after an error.
   */
  const loadData = async () => {
    setLoading(true);
    setError(null);

    try {
      const data = await fetchUsersWithProducts();
      setUsers(data);
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "An unexpected error occurred.";
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  /* Fetch data once when the component first mounts */
  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Loading state ----
  if (loading) {
    return (
      <div className="user-product-list__status">
        <div className="spinner" aria-label="Loading" />
        <p>Loading users and products&hellip;</p>
      </div>
    );
  }

  // ---- Error state ----
  if (error) {
    return (
      <div className="user-product-list__status user-product-list__status--error">
        <p className="user-product-list__error-message">
          Failed to load data: {error}
        </p>
        <button className="btn btn--retry" onClick={loadData}>
          Retry
        </button>
      </div>
    );
  }

  // ---- Empty state ----
  if (users.length === 0) {
    return (
      <div className="user-product-list__status">
        <p>No users found in the knowledge base.</p>
      </div>
    );
  }

  // ---- Success state ----
  return (
    <section className="user-product-list">
      <p className="user-product-list__summary">
        Showing {users.length} user{users.length !== 1 && "s"}
      </p>

      <div className="user-product-list__grid">
        {users.map((entry) => (
          <UserCard key={entry.user.id} data={entry} />
        ))}
      </div>
    </section>
  );
}
