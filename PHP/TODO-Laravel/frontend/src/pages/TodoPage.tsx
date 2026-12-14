/**
 * @file TodoPage.tsx
 * @description Main todo page — the authenticated user's todo dashboard.
 *
 * This page is wrapped by ProtectedRoute, so it's only accessible
 * to authenticated users. It renders the Layout (header with logout)
 * and the TodoList (form + filters + items).
 */

import { Layout } from '../components/Layout';
import { TodoList } from '../components/TodoList';

/**
 * @brief Todo page component.
 *
 * Combines Layout (header with user info and logout) and TodoList
 * (the main todo management UI) into the full page.
 *
 * @returns The todo page JSX
 */
export function TodoPage() {
  return (
    <Layout>
      <TodoList />
    </Layout>
  );
}
