/**
 * @file LoginForm.tsx
 * @description Login form component with email/password fields and error handling.
 *
 * This component manages its own form state (email, password, error, submitting)
 * and calls the auth context's login function on submit.
 *
 * REACT CONCEPT — Controlled Inputs:
 * The form inputs are "controlled" — their values come from React state,
 * and changes flow through onChange handlers. This is the standard React
 * pattern for forms (as opposed to uncontrolled inputs with refs).
 */

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AxiosError } from 'axios';

/**
 * @brief Login form with email and password inputs.
 *
 * On successful login, the auth context updates the user state,
 * which causes ProtectedRoute to allow access to the todo page.
 * The navigation happens automatically through React Router.
 *
 * @returns The login form JSX
 */
export function LoginForm() {
  /** Form field states — controlled inputs */
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  /** Error message to display (e.g., "Invalid credentials") */
  const [error, setError] = useState('');

  /** Whether the form is currently submitting (disables the button) */
  const [submitting, setSubmitting] = useState(false);

  /** Get the login function from auth context */
  const { login } = useAuth();

  /**
   * @brief Handle form submission.
   *
   * REACT CONCEPT — Form Event:
   * FormEvent is the TypeScript type for form submit events.
   * e.preventDefault() prevents the browser's default behavior
   * of refreshing the page on form submit (traditional HTML behavior).
   * In a SPA, we handle the submit in JavaScript instead.
   *
   * @param e The form submit event
   */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);

    try {
      /**
       * Call the login function from auth context.
       * This makes a POST /api/login request and stores the token.
       * If successful, the context updates user state, and React Router
       * redirects to the todo page.
       */
      await login({ email, password });
    } catch (err) {
      /**
       * Extract error message from the response.
       * Laravel returns: { "message": "Invalid credentials." }
       * Axios wraps this in err.response.data.
       */
      if (err instanceof AxiosError && err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('Login failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <h2>Login</h2>

      {/* Show error message if login failed */}
      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleSubmit}>
        {/* Email input field */}
        <div className="form-group">
          <label htmlFor="email">Email</label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@example.com"
            required
            autoComplete="email"
          />
        </div>

        {/* Password input field */}
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Your password"
            required
            autoComplete="current-password"
          />
        </div>

        {/* Submit button — disabled while submitting to prevent double-clicks */}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Logging in...' : 'Login'}
        </button>
      </form>

      {/* Link to registration page */}
      <p className="auth-switch">
        Don't have an account? <Link to="/register">Register</Link>
      </p>
    </div>
  );
}
