/**
 * @file AuthContext.tsx
 * @description React Context for global authentication state management.
 *
 * REACT CONCEPT — Context:
 * Context is React's built-in way to share state across the component tree
 * without passing props down manually through every level (aka "prop drilling").
 *
 * Think of it as a global variable that React components can subscribe to.
 * When the context value changes, all subscribed components re-render.
 *
 * This context provides:
 * - user: the currently authenticated user (or null)
 * - token: the API authentication token (or null)
 * - loading: whether we're checking authentication status
 * - login/register/logout functions
 *
 * ARCHITECTURE:
 * AuthContext is the SINGLE source of truth for auth state in the app.
 * Components use the useAuth() hook to access it (see hooks/useAuth.ts).
 *
 * On app startup, it checks localStorage for an existing token and
 * validates it by calling GET /api/user. If valid, the user is logged in
 * automatically. If invalid, the token is cleared.
 */

import { createContext, useCallback, useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import * as authApi from '../api/auth';
import { TOKEN_KEY } from '../api/client';
import type { LoginData, RegisterData, User } from '../types';

// ============================================================
// Context Type Definition
// ============================================================

/**
 * Shape of the AuthContext value — what components receive when they use this context.
 * Defined as a plain interface (framework-agnostic shape) then used by createContext.
 */
export interface AuthContextType {
  /** The currently authenticated user, or null if not logged in */
  user: User | null;

  /** Whether we're checking if an existing token is valid (on app startup) */
  loading: boolean;

  /**
   * @brief Log in with email and password.
   * Calls the API, stores the token, and updates context state.
   * @param data Login credentials
   */
  login: (data: LoginData) => Promise<void>;

  /**
   * @brief Register a new account.
   * Calls the API, stores the token, and updates context state.
   * @param data Registration data
   */
  register: (data: RegisterData) => Promise<void>;

  /**
   * @brief Log out the current user.
   * Calls the API (revokes token), clears localStorage, and resets state.
   */
  logout: () => Promise<void>;
}

// ============================================================
// Context Creation
// ============================================================

/**
 * Create the React Context with a default value.
 *
 * createContext() requires an initial value, but it's only used if a component
 * tries to use the context WITHOUT a Provider above it in the tree.
 * In practice, we always wrap the app in AuthProvider, so this default
 * is just for TypeScript type satisfaction.
 *
 * The functions throw errors because they should never be called without
 * a proper Provider — if they are, something is wrong with the component tree.
 */
export const AuthContext = createContext<AuthContextType>({
  user: null,
  loading: true,
  login: async () => { throw new Error('AuthProvider not found'); },
  register: async () => { throw new Error('AuthProvider not found'); },
  logout: async () => { throw new Error('AuthProvider not found'); },
});

// ============================================================
// Provider Component
// ============================================================

/**
 * Props for the AuthProvider component.
 * 'children' is the React component tree that will have access to the context.
 */
interface AuthProviderProps {
  children: ReactNode;
}

/**
 * @brief AuthProvider wraps the app and provides authentication state to all children.
 *
 * REACT CONCEPT — Provider Pattern:
 * The Provider component holds the state and provides it to the context.
 * Any child component (at any depth) can access the state via useContext().
 *
 * Usage (in App.tsx):
 *   <AuthProvider>
 *     <App />
 *   </AuthProvider>
 *
 * Then any child component can do:
 *   const { user, login, logout } = useAuth();
 *
 * @param props.children The component tree to wrap
 * @returns The context Provider component wrapping the children
 */
export function AuthProvider({ children }: AuthProviderProps) {
  /**
   * useState<User | null> tracks the authenticated user.
   * null means not logged in (or checking).
   */
  const [user, setUser] = useState<User | null>(null);

  /**
   * loading is true while we're checking if an existing token is valid.
   * This prevents the UI from briefly showing the login page on refresh
   * while the API check is in progress.
   */
  const [loading, setLoading] = useState(true);

  /**
   * REACT CONCEPT — useEffect with empty dependency array:
   * useEffect(() => { ... }, []) runs ONCE when the component mounts.
   * This is like componentDidMount in class components.
   *
   * On app startup, we check if there's a saved token in localStorage.
   * If yes, we validate it by calling GET /api/user.
   * If the token is valid, we set the user state (auto-login).
   * If the token is invalid (401), the Axios interceptor clears it.
   */
  useEffect(() => {
    const checkAuth = async () => {
      const token = localStorage.getItem(TOKEN_KEY);

      if (token) {
        try {
          /** Validate the stored token by fetching the user profile */
          const userData = await authApi.getUser();
          setUser(userData);
        } catch {
          /**
           * Token is invalid or expired.
           * The Axios interceptor in client.ts already removes the token
           * from localStorage on 401, so we just clear the user state.
           */
          localStorage.removeItem(TOKEN_KEY);
          setUser(null);
        }
      }

      /** Whether auth succeeded or failed, we're done loading */
      setLoading(false);
    };

    checkAuth();
  }, []);

  /**
   * @brief Log in with email and password.
   *
   * REACT CONCEPT — useCallback:
   * useCallback memoizes the function so it doesn't get recreated on every render.
   * This is important because these functions are passed as context values —
   * if they're recreated, every consumer re-renders.
   * The empty dependency array [] means the function never changes.
   *
   * @param data Login credentials (email, password)
   * @throws Re-throws API errors so the calling component can show error messages
   */
  const login = useCallback(async (data: LoginData) => {
    /** Call the API — this throws on 401 (invalid credentials) or 422 (validation) */
    const response = await authApi.login(data);

    /** Store the token in localStorage for future requests */
    localStorage.setItem(TOKEN_KEY, response.token);

    /** Update the context state — all subscribed components will re-render */
    setUser(response.user);
  }, []);

  /**
   * @brief Register a new account.
   * Same pattern as login — call API, store token, set user.
   *
   * @param data Registration data (name, email, password, password_confirmation)
   * @throws Re-throws API errors for the calling component to handle
   */
  const register = useCallback(async (data: RegisterData) => {
    const response = await authApi.register(data);
    localStorage.setItem(TOKEN_KEY, response.token);
    setUser(response.user);
  }, []);

  /**
   * @brief Log out the current user.
   * Calls the API to revoke the token, then clears local state.
   */
  const logout = useCallback(async () => {
    try {
      /** Call the API to revoke the token on the server side */
      await authApi.logout();
    } catch {
      /** Even if the API call fails, clear local state — the token might already be invalid */
    }

    /** Remove the token from localStorage */
    localStorage.removeItem(TOKEN_KEY);

    /** Reset user state — UI will show the login page */
    setUser(null);
  }, []);

  /**
   * The value prop is what all consumers receive via useContext(AuthContext).
   * When any of these values change, all consumers re-render.
   */
  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}
