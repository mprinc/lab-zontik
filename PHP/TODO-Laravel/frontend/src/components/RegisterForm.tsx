/**
 * @file RegisterForm.tsx
 * @description Registration form component with name, email, password fields.
 *
 * Similar to LoginForm but with additional fields (name, password confirmation).
 * On successful registration, the user is automatically logged in —
 * the backend returns a token immediately, so no separate login step needed.
 *
 * Handles two types of errors:
 * 1. Validation errors (422) — field-specific errors from Laravel
 * 2. General errors — connection issues, server errors, etc.
 */

import { useState } from 'react';
import type { FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AxiosError } from 'axios';

/**
 * @brief Registration form with name, email, password, and confirmation fields.
 *
 * On successful registration, the auth context is updated with the new user
 * and token, which redirects to the todo page via React Router.
 *
 * @returns The registration form JSX
 */
export function RegisterForm() {
  /** Form field states */
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  /** General error message */
  const [error, setError] = useState('');

  /**
   * Field-specific validation errors from the Laravel backend.
   * Laravel returns errors as: { "errors": { "email": ["The email has already been taken."] } }
   * We store them as a Record<string, string[]> and display under each field.
   */
  const [fieldErrors, setFieldErrors] = useState<Record<string, string[]>>({});

  /** Whether the form is currently submitting */
  const [submitting, setSubmitting] = useState(false);

  /** Get the register function from auth context */
  const { register } = useAuth();

  /**
   * @brief Handle form submission.
   *
   * Calls the register function with all form data.
   * The backend validates and either creates the user or returns errors.
   *
   * @param e The form submit event
   */
  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setFieldErrors({});
    setSubmitting(true);

    try {
      await register({
        name,
        email,
        password,
        password_confirmation: passwordConfirmation,
      });
    } catch (err) {
      if (err instanceof AxiosError && err.response?.data) {
        const data = err.response.data;

        /**
         * Laravel 422 responses include field-specific errors.
         * We display these under the corresponding form fields.
         */
        if (data.errors) {
          setFieldErrors(data.errors);
        }

        /** Also set the general error message */
        if (data.message) {
          setError(data.message);
        }
      } else {
        setError('Registration failed. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="auth-container">
      <h2>Register</h2>

      {/* Show general error message */}
      {error && <div className="error-message">{error}</div>}

      <form onSubmit={handleSubmit}>
        {/* Name input field */}
        <div className="form-group">
          <label htmlFor="name">Name</label>
          <input
            id="name"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Your name"
            required
            autoComplete="name"
          />
          {/* Show field-specific validation errors */}
          {fieldErrors.name?.map((msg, i) => (
            <span key={i} className="field-error">{msg}</span>
          ))}
        </div>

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
          {fieldErrors.email?.map((msg, i) => (
            <span key={i} className="field-error">{msg}</span>
          ))}
        </div>

        {/* Password input field */}
        <div className="form-group">
          <label htmlFor="password">Password</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Minimum 8 characters"
            required
            minLength={8}
            autoComplete="new-password"
          />
          {fieldErrors.password?.map((msg, i) => (
            <span key={i} className="field-error">{msg}</span>
          ))}
        </div>

        {/* Password confirmation field */}
        <div className="form-group">
          <label htmlFor="password_confirmation">Confirm Password</label>
          <input
            id="password_confirmation"
            type="password"
            value={passwordConfirmation}
            onChange={(e) => setPasswordConfirmation(e.target.value)}
            placeholder="Repeat your password"
            required
            minLength={8}
            autoComplete="new-password"
          />
        </div>

        {/* Submit button */}
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Registering...' : 'Register'}
        </button>
      </form>

      {/* Link to login page */}
      <p className="auth-switch">
        Already have an account? <Link to="/login">Login</Link>
      </p>
    </div>
  );
}
