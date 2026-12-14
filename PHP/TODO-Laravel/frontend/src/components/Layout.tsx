/**
 * @file Layout.tsx
 * @description Page layout component with header, user info, and logout button.
 *
 * This component wraps page content and provides:
 * - A header bar with the app title
 * - The logged-in user's name
 * - A logout button
 *
 * It's used by authenticated pages to provide a consistent layout.
 */

import type { ReactNode } from 'react';
import { useAuth } from '../hooks/useAuth';

/** Props for the Layout component */
interface LayoutProps {
  /** The page content to render inside the layout */
  children: ReactNode;
}

/**
 * @brief Application layout with header and content area.
 *
 * @param props.children The page content
 * @returns The layout with header and children
 */
export function Layout({ children }: LayoutProps) {
  const { user, logout } = useAuth();

  /**
   * @brief Handle logout button click.
   * Calls the logout function from auth context, which:
   * 1. Calls POST /api/logout to revoke the token on the server
   * 2. Clears the token from localStorage
   * 3. Sets user to null, which triggers redirect to /login via ProtectedRoute
   */
  const handleLogout = async () => {
    await logout();
  };

  return (
    <div className="layout">
      {/* Header bar with app title and user controls */}
      <header className="header">
        <h1>TODO App</h1>

        {/* Show user info and logout only if authenticated */}
        {user && (
          <div className="user-info">
            {/* Display the user's name */}
            <span>Hello, {user.name}</span>
            <button onClick={handleLogout} className="btn btn-logout">
              Logout
            </button>
          </div>
        )}
      </header>

      {/* Main content area — each page renders its content here */}
      <main className="main-content">
        {children}
      </main>
    </div>
  );
}
