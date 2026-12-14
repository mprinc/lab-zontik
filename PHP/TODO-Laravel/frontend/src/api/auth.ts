/**
 * @file auth.ts
 * @description API functions for authentication (register, login, logout, getUser).
 *
 * This module provides pure async functions for authentication operations.
 * It has NO React imports — it's a framework-agnostic service layer.
 *
 * Each function:
 * 1. Makes an HTTP request to the Laravel backend
 * 2. Returns the typed response data
 * 3. Throws an AxiosError if the request fails
 *
 * The React hooks (useAuth) call these functions and manage state around them.
 */

import client from './client';
import type { AuthResponse, LoginData, RegisterData, User } from '../types';

/**
 * @brief Register a new user account.
 *
 * Sends a POST request to /api/register with the user's details.
 * The backend (AuthController::register) validates the input,
 * creates the user, and returns a Sanctum API token.
 *
 * @param data Registration data (name, email, password, password_confirmation)
 * @returns The new user's profile and API token
 * @throws AxiosError with 422 status if validation fails (e.g., email already taken)
 */
export async function register(data: RegisterData): Promise<AuthResponse> {
  /**
   * client.post<AuthResponse>('/register', data) sends:
   *   POST /api/register
   *   Content-Type: application/json
   *   Body: { name, email, password, password_confirmation }
   *
   * The generic <AuthResponse> tells TypeScript the shape of response.data.
   * Axios wraps the actual JSON in a response object — .data gets the body.
   */
  const response = await client.post<AuthResponse>('/register', data);
  return response.data;
}

/**
 * @brief Log in with existing credentials.
 *
 * Sends a POST request to /api/login with email and password.
 * The backend (AuthController::login) verifies the credentials
 * and returns a new Sanctum API token if valid.
 *
 * @param data Login credentials (email, password)
 * @returns The user's profile and new API token
 * @throws AxiosError with 401 if credentials are invalid
 * @throws AxiosError with 422 if validation fails (e.g., missing email)
 */
export async function login(data: LoginData): Promise<AuthResponse> {
  const response = await client.post<AuthResponse>('/login', data);
  return response.data;
}

/**
 * @brief Log out the current user by revoking the API token.
 *
 * Sends a POST request to /api/logout with the current Bearer token.
 * The backend (AuthController::logout) deletes the token from the
 * personal_access_tokens table, making it permanently invalid.
 *
 * After this call, the client should also remove the token from localStorage.
 *
 * @throws AxiosError with 401 if the token is already invalid
 */
export async function logout(): Promise<void> {
  await client.post('/logout');
}

/**
 * @brief Get the currently authenticated user's profile.
 *
 * Sends a GET request to /api/user with the current Bearer token.
 * The backend (AuthController::user) returns the user data if the
 * token is valid, or 401 if not.
 *
 * Used on app startup to check if a stored token is still valid.
 *
 * @returns The authenticated user's profile data
 * @throws AxiosError with 401 if the token is invalid/expired
 */
export async function getUser(): Promise<User> {
  const response = await client.get<User>('/user');
  return response.data;
}
