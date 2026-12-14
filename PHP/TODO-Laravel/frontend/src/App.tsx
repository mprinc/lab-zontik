/**
 * @file App.tsx
 * @description Root application component with routing and auth provider.
 *
 * This is the top-level component that sets up:
 * 1. AuthProvider — global authentication state for all child components
 * 2. BrowserRouter — client-side routing (URL -> component mapping)
 * 3. Routes — which component renders for which URL path
 *
 * REACT ROUTER CONCEPT — Client-Side Routing:
 * React Router intercepts link clicks and URL changes, then renders
 * the matching component WITHOUT a full page reload. This is what makes
 * React a "Single-Page Application" (SPA) — only one HTML page is loaded,
 * and JavaScript handles all navigation.
 *
 * Route structure:
 * - /login    -> LoginPage (public)
 * - /register -> RegisterPage (public)
 * - /todos    -> TodoPage (protected — requires authentication)
 * - /         -> redirects to /todos
 * - *         -> redirects to /todos (catch-all for unknown paths)
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { TodoPage } from './pages/TodoPage';

/**
 * @brief Root application component.
 *
 * The component hierarchy is:
 *   App
 *   └── AuthProvider (global auth state)
 *       └── BrowserRouter (routing)
 *           └── Routes (URL matching)
 *               ├── /login -> LoginPage
 *               ├── /register -> RegisterPage
 *               ├── /todos -> ProtectedRoute -> TodoPage
 *               └── / -> redirect to /todos
 *
 * @returns The root application JSX
 */
function App() {
  return (
    /**
     * AuthProvider wraps everything so any component can access
     * authentication state via the useAuth() hook.
     */
    <AuthProvider>
      {/**
       * BrowserRouter enables client-side routing.
       * It uses the browser's History API (pushState/popState) to
       * change the URL without reloading the page.
       */}
      <BrowserRouter>
        {/**
         * Routes is the container for all Route definitions.
         * It renders the FIRST Route whose path matches the current URL.
         */}
        <Routes>
          {/** Public routes — accessible to everyone */}
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/**
           * Protected route — requires authentication.
           * ProtectedRoute checks if the user is logged in.
           * If not, it redirects to /login.
           * If yes, it renders the TodoPage.
           */}
          <Route
            path="/todos"
            element={
              <ProtectedRoute>
                <TodoPage />
              </ProtectedRoute>
            }
          />

          {/**
           * Root path — redirect to /todos.
           * Navigate with replace prevents this redirect from polluting
           * the browser history (user can't "back" to /).
           */}
          <Route path="/" element={<Navigate to="/todos" replace />} />

          {/**
           * Catch-all route — handles any unknown path.
           * The "*" path matches anything not matched by previous routes.
           */}
          <Route path="*" element={<Navigate to="/todos" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}

export default App;
