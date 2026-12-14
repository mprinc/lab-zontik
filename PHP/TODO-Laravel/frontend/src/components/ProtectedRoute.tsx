/**
 * @file ProtectedRoute.tsx
 * @description Route guard component that redirects unauthenticated users to login.
 *
 * REACT CONCEPT — Route Guards:
 * A route guard is a component that wraps other components and controls
 * access based on some condition (in this case, authentication).
 *
 * If the user is authenticated → render the children (the protected page).
 * If the user is NOT authenticated → redirect to the login page.
 * If we're still checking auth status → show a loading indicator.
 *
 * Usage in App.tsx:
 *   <Route path="/todos" element={
 *     <ProtectedRoute>
 *       <TodoPage />
 *     </ProtectedRoute>
 *   } />
 */

import { Navigate } from 'react-router-dom';
import type { ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';

/** Props for the ProtectedRoute component */
interface ProtectedRouteProps {
  /** The component(s) to render if the user is authenticated */
  children: ReactNode;
}

/**
 * @brief Protect a route by requiring authentication.
 *
 * Checks the auth context:
 * - If loading: shows a loading message (prevents flash of login page)
 * - If no user: redirects to /login using React Router's Navigate component
 * - If user exists: renders the children
 *
 * @param props.children The protected content to render
 * @returns The children if authenticated, Navigate to /login if not
 */
export function ProtectedRoute({ children }: ProtectedRouteProps) {
  const { user, loading } = useAuth();

  /**
   * While checking if the stored token is valid, show a loading state.
   * Without this, the UI would briefly flash the login page on every
   * page refresh, even if the user has a valid token.
   */
  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  /**
   * If no user is logged in, redirect to the login page.
   *
   * REACT ROUTER CONCEPT — Navigate:
   * <Navigate to="/login" replace /> performs a client-side redirect.
   * - replace: replaces the current history entry instead of pushing a new one.
   *   This means pressing "back" won't go back to the protected page
   *   (which would just redirect again, creating an infinite loop).
   */
  if (!user) {
    return <Navigate to="/login" replace />;
  }

  /**
   * User is authenticated — render the protected content.
   * The <></> fragment is a React Fragment — it renders children
   * without adding an extra DOM element.
   */
  return <>{children}</>;
}
