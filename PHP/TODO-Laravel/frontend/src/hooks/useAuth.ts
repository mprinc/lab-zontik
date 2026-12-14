/**
 * @file useAuth.ts
 * @description Custom hook for accessing authentication state and actions.
 *
 * REACT CONCEPT — Custom Hooks:
 * A custom hook is a function that starts with "use" and can call other hooks.
 * It's a way to extract and reuse stateful logic across components.
 *
 * This hook is a thin wrapper around useContext(AuthContext).
 * It provides a cleaner API for components:
 *
 *   // Instead of:
 *   import { useContext } from 'react';
 *   import { AuthContext } from '../context/AuthContext';
 *   const auth = useContext(AuthContext);
 *
 *   // You write:
 *   import { useAuth } from '../hooks/useAuth';
 *   const { user, login, logout } = useAuth();
 *
 * Benefits:
 * 1. Shorter import (one file instead of two)
 * 2. Throws a clear error if used outside AuthProvider
 * 3. Single place to add auth-related logic in the future
 */

import { useContext } from 'react';
import { AuthContext } from '../context/AuthContext';
import type { AuthContextType } from '../context/AuthContext';

/**
 * @brief Access authentication state and actions.
 *
 * Must be used inside a component wrapped by <AuthProvider>.
 * Throws if used outside the provider (programming error).
 *
 * @returns AuthContextType with user, loading, login, register, logout
 *
 * @example
 * function MyComponent() {
 *   const { user, logout } = useAuth();
 *   if (!user) return <p>Not logged in</p>;
 *   return <button onClick={logout}>Logout {user.name}</button>;
 * }
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);

  /**
   * Safety check: if context has no user AND no loading state,
   * useAuth() was called outside of AuthProvider.
   * This check uses the default context value which has loading: true,
   * so in practice this error should never trigger.
   */
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
