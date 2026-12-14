<?php

/**
 * @file AuthTest.php
 * @description Feature tests for the authentication system (register, login, logout, user).
 *
 * LARAVEL CONCEPT — Feature Tests:
 * Feature tests make actual HTTP requests to the application and assert
 * on the responses. They test the FULL request lifecycle:
 *   HTTP request → middleware → controller → database → response
 *
 * This is different from unit tests, which test isolated classes/methods.
 *
 * LARAVEL CONCEPT — RefreshDatabase Trait:
 * This trait wraps each test in a database transaction that is rolled back
 * after the test finishes. This ensures every test starts with a clean database.
 * It's like a beforeEach(() => resetDatabase()) in JavaScript testing.
 *
 * LARAVEL CONCEPT — Test Methods:
 * - $this->postJson('/api/register', $data) → sends a POST request with JSON body
 * - $this->getJson('/api/user')            → sends a GET request expecting JSON
 * - ->assertStatus(201)                    → asserts the HTTP status code
 * - ->assertJsonStructure([...])           → asserts the JSON response shape
 * - ->assertJson([...])                    → asserts exact JSON values
 *
 * Equivalent to: supertest in Node.js / httpx in Python FastAPI testing.
 */

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class AuthTest extends TestCase
{
    /**
     * RefreshDatabase resets the database between tests.
     * Each test gets a clean database with all migrations applied.
     */
    use RefreshDatabase;

    // ================================================================
    // Registration Tests
    // ================================================================

    /**
     * @brief Verify that a user can register with valid credentials.
     *
     * Sends a valid registration request and expects:
     * - HTTP 201 (Created)
     * - Response contains user data and an API token
     * - User exists in the database
     */
    public function test_user_can_register_with_valid_credentials(): void
    {
        $response = $this->postJson('/api/register', [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        /**
         * assertStatus(201) verifies the HTTP status code is 201 (Created).
         * assertJsonStructure() verifies the response JSON has the expected keys.
         * This doesn't check values — just that the keys exist.
         */
        $response
            ->assertStatus(201)
            ->assertJsonStructure([
                'user' => ['id', 'name', 'email'],
                'token',
            ]);

        /**
         * assertDatabaseHas() verifies a row exists in the specified table.
         * This confirms the user was actually saved to the database,
         * not just returned in the response.
         */
        $this->assertDatabaseHas('users', [
            'email' => 'test@example.com',
            'name' => 'Test User',
        ]);
    }

    /**
     * @brief Verify that registration fails when required fields are missing.
     *
     * Sends an empty request body and expects:
     * - HTTP 422 (Unprocessable Entity)
     * - Validation errors for name, email, and password
     */
    public function test_registration_fails_without_required_fields(): void
    {
        $response = $this->postJson('/api/register', []);

        /**
         * assertStatus(422) = validation error.
         * assertJsonValidationErrors() checks that specific fields have errors.
         * Laravel returns: { "errors": { "name": ["..."], "email": ["..."] } }
         */
        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors(['name', 'email', 'password']);
    }

    /**
     * @brief Verify that registration fails when the email is already taken.
     *
     * Creates a user first, then tries to register with the same email.
     * Expects HTTP 422 with an email validation error.
     */
    public function test_registration_fails_with_duplicate_email(): void
    {
        /**
         * User::factory()->create() creates a user in the database using
         * the UserFactory. We override the email to control the test data.
         */
        User::factory()->create(['email' => 'existing@example.com']);

        $response = $this->postJson('/api/register', [
            'name' => 'New User',
            'email' => 'existing@example.com',
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ]);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors(['email']);
    }

    // ================================================================
    // Login Tests
    // ================================================================

    /**
     * @brief Verify that a user can log in with correct credentials.
     *
     * Creates a user, then logs in with their email and password.
     * Expects the response to contain user data and a token.
     */
    public function test_user_can_login_with_correct_password(): void
    {
        /**
         * Create a user with a known password.
         * The UserFactory hashes 'password' by default, but we explicitly
         * set it here for clarity in the test.
         */
        User::factory()->create([
            'email' => 'test@example.com',
            'password' => 'password123',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'test@example.com',
            'password' => 'password123',
        ]);

        $response
            ->assertStatus(200)
            ->assertJsonStructure([
                'user' => ['id', 'name', 'email'],
                'token',
            ]);
    }

    /**
     * @brief Verify that login fails with a wrong password.
     */
    public function test_login_fails_with_wrong_password(): void
    {
        User::factory()->create([
            'email' => 'test@example.com',
            'password' => 'correct-password',
        ]);

        $response = $this->postJson('/api/login', [
            'email' => 'test@example.com',
            'password' => 'wrong-password',
        ]);

        $response
            ->assertStatus(401)
            ->assertJson(['message' => 'Invalid credentials.']);
    }

    /**
     * @brief Verify that login fails when the email doesn't exist.
     */
    public function test_login_fails_with_nonexistent_email(): void
    {
        $response = $this->postJson('/api/login', [
            'email' => 'nobody@example.com',
            'password' => 'password123',
        ]);

        $response
            ->assertStatus(401)
            ->assertJson(['message' => 'Invalid credentials.']);
    }

    // ================================================================
    // Logout Tests
    // ================================================================

    /**
     * @brief Verify that an authenticated user can log out.
     *
     * Note: We use a real Sanctum token (not actingAs) because the logout
     * method calls currentAccessToken()->delete(), which requires an actual
     * token object. actingAs() doesn't create a real token in the database.
     *
     * After logout, the token should be revoked (deleted from database).
     */
    public function test_authenticated_user_can_logout(): void
    {
        $user = User::factory()->create();

        /**
         * Create a real Sanctum token — this inserts a row into
         * personal_access_tokens table and returns the plaintext token.
         * We use this plaintext token in the Authorization header.
         */
        $token = $user->createToken('test-token')->plainTextToken;

        /**
         * Send the request with the real Bearer token.
         * withToken() adds the Authorization: Bearer header.
         */
        $response = $this->withToken($token)
            ->postJson('/api/logout');

        $response
            ->assertStatus(200)
            ->assertJson(['message' => 'Logged out successfully.']);

        /** Verify the token was deleted from the database */
        $this->assertDatabaseCount('personal_access_tokens', 0);
    }

    // ================================================================
    // User Profile Tests
    // ================================================================

    /**
     * @brief Verify that an authenticated user can get their profile.
     */
    public function test_authenticated_user_can_get_their_profile(): void
    {
        $user = User::factory()->create([
            'name' => 'Jane Doe',
            'email' => 'jane@example.com',
        ]);

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/user');

        $response
            ->assertStatus(200)
            ->assertJson([
                'name' => 'Jane Doe',
                'email' => 'jane@example.com',
            ]);
    }

    /**
     * @brief Verify that unauthenticated requests to protected routes return 401.
     *
     * Without a Bearer token (or with an invalid one), Sanctum middleware
     * should return 401 Unauthorized.
     */
    public function test_unauthenticated_request_returns_401(): void
    {
        $response = $this->getJson('/api/user');

        $response->assertStatus(401);
    }
}
