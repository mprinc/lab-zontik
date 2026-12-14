/**
 * @file RegisterPage.tsx
 * @description Registration page — renders the RegisterForm component.
 *
 * If the user is already authenticated, redirects to the todo page.
 */

import { Navigate } from 'react-router-dom';
import { RegisterForm } from '../components/RegisterForm';
import { useAuth } from '../hooks/useAuth';

/**
 * @brief Registration page component.
 *
 * Checks auth state:
 * - If already logged in → redirect to /todos
 * - If loading → show loading indicator
 * - If not logged in → show the registration form
 *
 * @returns The registration page JSX
 */
export function RegisterPage() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (user) {
    return <Navigate to="/todos" replace />;
  }

  return <RegisterForm />;
}
