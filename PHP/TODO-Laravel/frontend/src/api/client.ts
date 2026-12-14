/**
 * @file client.ts
 * @description Configured Axios HTTP client instance for API communication.
 *
 * This module creates a pre-configured Axios instance that:
 * 1. Sets the base URL for all API requests (/api)
 * 2. Automatically attaches the Bearer token to every request
 * 3. Handles 401 (Unauthorized) responses by clearing the token
 *
 * All API modules (auth.ts, todos.ts) import and use this client
 * instead of creating their own Axios instances. This ensures
 * consistent configuration across all API calls.
 *
 * ARCHITECTURE NOTE:
 * This file has NO React imports — it's a pure service layer.
 * It can be used in tests, CLI scripts, or any other context.
 */

import axios from 'axios';

/**
 * localStorage key where the Sanctum API token is stored.
 * Used by the auth interceptor to attach the token to requests
 * and by the error interceptor to clear it on 401 responses.
 */
const TOKEN_KEY = 'auth_token';

/**
 * Pre-configured Axios instance for all API requests.
 *
 * Axios is an HTTP client library (like fetch but with more features).
 * By creating an instance with axios.create(), we can set default
 * configuration that applies to every request made with this client.
 *
 * baseURL: '/api' means all request paths are relative to /api.
 *   So client.get('/todos') actually requests /api/todos.
 *   The Vite dev server proxy then forwards this to http://localhost:8000/api/todos.
 *
 * headers: 'Accept: application/json' tells Laravel we want JSON responses.
 *   Without this, Laravel might return HTML error pages instead of JSON.
 *   'Content-Type: application/json' tells Laravel our request body is JSON.
 */
const client = axios.create({
  baseURL: '/api',
  headers: {
    'Accept': 'application/json',
    'Content-Type': 'application/json',
  },
});

/**
 * REQUEST INTERCEPTOR: Attach the Bearer token to every outgoing request.
 *
 * Axios interceptors are functions that run before a request is sent
 * or after a response is received. They're like Express middleware
 * but for the HTTP client side.
 *
 * This interceptor checks localStorage for a stored token and adds it
 * to the Authorization header if found. This way, API modules don't
 * need to manually attach the token to every request.
 *
 * The Sanctum middleware on the backend reads this header:
 *   Authorization: Bearer 1|a7Gac0NhvcDznvi...
 * and uses it to identify the authenticated user.
 */
client.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);

  if (token) {
    /**
     * Set the Authorization header to "Bearer <token>".
     * This is the standard format for token-based authentication.
     * The backend's auth:sanctum middleware extracts the token from this header.
     */
    config.headers.Authorization = `Bearer ${token}`;
  }

  return config;
});

/**
 * RESPONSE INTERCEPTOR: Handle 401 (Unauthorized) responses.
 *
 * If the backend returns 401, it means the token is invalid or expired.
 * In that case, we:
 * 1. Remove the invalid token from localStorage
 * 2. Redirect the user to the login page
 * 3. Re-throw the error so the calling code can handle it too
 *
 * The second parameter to interceptors.response.use() is the error handler.
 * The first parameter (for successful responses) is null — we don't
 * need to modify successful responses.
 */
client.interceptors.response.use(
  /** Success handler: pass through unchanged */
  (response) => response,

  /** Error handler: handle 401 by clearing auth state */
  (error) => {
    if (error.response?.status === 401) {
      /** Remove the invalid/expired token */
      localStorage.removeItem(TOKEN_KEY);

      /**
       * Redirect to the login page if not already there.
       * window.location.pathname checks the current URL path.
       * We avoid redirecting if already on /login to prevent infinite loops.
       */
      if (window.location.pathname !== '/login') {
        window.location.href = '/login';
      }
    }

    /**
     * Re-throw the error so calling code (e.g., hooks) can catch it
     * and show error messages to the user.
     * Promise.reject() ensures the error propagates through the promise chain.
     */
    return Promise.reject(error);
  }
);

export default client;
export { TOKEN_KEY };
