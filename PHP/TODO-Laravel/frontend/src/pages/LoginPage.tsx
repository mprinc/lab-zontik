/**
 * @file LoginPage.tsx
 * @description Login page — renders the LoginForm component.
 *
 * If the user is already authenticated, redirects to the todo page.
 * This prevents logged-in users from seeing the login form.
 */

import { Navigate } from 'react-router-dom';
import { LoginForm } from '../components/LoginForm';
import { useAuth } from '../hooks/useAuth';

/**
 * @brief Login page component.
 *
 * Checks auth state:
 * - If already logged in → redirect to /todos
 * - If loading → show loading indicator
 * - If not logged in → show the login form
 *
 * @returns The login page JSX
 */
export function LoginPage() {
  const { user, loading } = useAuth();

  /** Show loading while checking auth status */
  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  /** If already authenticated, redirect to the todo page */
  if (user) {
    return <Navigate to="/todos" replace />;
  }

  return <LoginForm />;
}
