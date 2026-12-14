<?php

/**
 * @file AuthController.php
 * @description Handles user authentication: registration, login, logout, and user info.
 *
 * LARAVEL CONCEPT — Controllers:
 * Controllers are like Express route handlers but organized into classes.
 * Each public method handles one HTTP endpoint. The routing file (routes/api.php)
 * maps URLs to controller methods.
 *
 * In Express you'd write:
 *   router.post('/register', (req, res) => { ... });
 *
 * In Laravel:
 *   Route::post('/register', [AuthController::class, 'register']);
 *   // Then the register() method in this class handles the request
 *
 * AUTHENTICATION FLOW (Sanctum Token-Based):
 * 1. User sends POST /api/register or POST /api/login with credentials
 * 2. Server validates credentials and creates a Sanctum token
 * 3. Server returns the token as a plain string in the response
 * 4. Frontend stores the token (e.g., in localStorage)
 * 5. Frontend sends the token in every request: Authorization: Bearer <token>
 * 6. Sanctum middleware validates the token and attaches the user to the request
 *
 * This is similar to JWT auth in Node.js, but Sanctum tokens are stored in the
 * database (personal_access_tokens table) rather than being self-contained like JWTs.
 * Advantages: you can revoke individual tokens, see when they were last used.
 */

namespace App\Http\Controllers;

use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * @brief Register a new user and return an API token.
     *
     * This method:
     * 1. Validates the request data (handled by RegisterRequest — see that file)
     * 2. Creates a new user in the database
     * 3. Generates a Sanctum API token for immediate authentication
     * 4. Returns the user data and token
     *
     * LARAVEL CONCEPT — Type-Hinted Request Injection:
     * The parameter type `RegisterRequest` tells Laravel to:
     * 1. Create an instance of RegisterRequest
     * 2. Run its validation rules automatically
     * 3. If validation fails, return a 422 JSON response with error details
     * 4. If validation passes, inject the validated request into this method
     *
     * This is dependency injection — Laravel's service container automatically
     * resolves the parameter type and creates the right object.
     * Equivalent to NestJS's @Body() with a ValidationPipe DTO.
     *
     * @param RegisterRequest $request The validated registration data (name, email, password)
     * @return JsonResponse JSON response with user data and authentication token
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        /**
         * User::create() is Eloquent's mass-assignment method.
         * It creates a new record in the "users" table with the given data.
         *
         * $request->validated() returns ONLY the fields that passed validation.
         * This is safer than $request->all() which could include extra fields.
         *
         * The password is automatically hashed because User model has:
         *   'password' => 'hashed' in its $casts array.
         * So we can pass the plaintext password and Laravel hashes it for us.
         *
         * Equivalent to:
         *   const user = await prisma.user.create({ data: req.body });
         */
        $user = User::create($request->validated());

        /**
         * createToken('auth-token') generates a new Sanctum API token.
         * - 'auth-token' is just a label/name for the token (for your reference)
         * - The method creates a row in personal_access_tokens table
         * - plainTextToken is the actual token string to send to the frontend
         *
         * The token format is: "{tokenId}|{randomString}"
         * Only the SHA-256 hash of the random string is stored in the database.
         * The plaintext token is only available at creation time.
         *
         * Equivalent to: jwt.sign({ userId: user.id }, SECRET)
         */
        $token = $user->createToken('auth-token')->plainTextToken;

        /**
         * response()->json() creates a JSON response.
         * The second parameter (201) is the HTTP status code.
         * 201 = Created — standard for successful resource creation.
         *
         * Equivalent to: res.status(201).json({ user, token });
         */
        return response()->json([
            'user' => $user,
            'token' => $token,
        ], 201);
    }

    /**
     * @brief Authenticate a user and return an API token.
     *
     * This method:
     * 1. Validates email and password (via LoginRequest)
     * 2. Looks up the user by email
     * 3. Verifies the password against the stored hash
     * 4. If valid, generates and returns a new API token
     * 5. If invalid, returns a 401 Unauthorized error
     *
     * @param LoginRequest $request The validated login data (email, password)
     * @return JsonResponse JSON response with user data and token, or 401 error
     */
    public function login(LoginRequest $request): JsonResponse
    {
        /**
         * User::where('email', $email)->first() is Eloquent's query builder.
         * - where() adds a WHERE clause: WHERE email = '...'
         * - first() gets the first matching record (or null if none found)
         *
         * Equivalent to:
         *   const user = await prisma.user.findUnique({ where: { email } });
         */
        $user = User::where('email', $request->email)->first();

        /**
         * Hash::check(plaintext, hash) verifies a password against its bcrypt hash.
         * Returns true if the plaintext password matches the stored hash.
         *
         * We check both conditions:
         * 1. $user exists (email was found in the database)
         * 2. The password matches the stored hash
         *
         * The ! operator negates: if either condition is false, return an error.
         *
         * Equivalent to: await bcrypt.compare(password, user.password)
         */
        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'message' => 'Invalid credentials.',
            ], 401);
        }

        /** Generate a new API token for this login session */
        $token = $user->createToken('auth-token')->plainTextToken;

        return response()->json([
            'user' => $user,
            'token' => $token,
        ]);
    }

    /**
     * @brief Log out the current user by revoking their API token.
     *
     * LARAVEL CONCEPT — $request->user():
     * When a request passes through the 'auth:sanctum' middleware,
     * Laravel attaches the authenticated User model to the request.
     * $request->user() returns that User instance.
     *
     * Equivalent to: req.user in Express/Passport middleware.
     *
     * SANCTUM CONCEPT — Token Revocation:
     * currentAccessToken() returns the token model used in this request.
     * delete() removes it from the personal_access_tokens table.
     * After this, the token can never be used again.
     *
     * Unlike JWTs (which can't be revoked without a blacklist),
     * Sanctum tokens are database records that can simply be deleted.
     *
     * @param Request $request The authenticated request
     * @return JsonResponse Confirmation message with 200 status
     */
    public function logout(Request $request): JsonResponse
    {
        /** Delete the token that was used to authenticate this request */
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Logged out successfully.',
        ]);
    }

    /**
     * @brief Return the currently authenticated user's data.
     *
     * This endpoint lets the frontend check if a stored token is still valid
     * and get the user's profile data. If the token is invalid/expired,
     * the auth:sanctum middleware returns 401 before this method runs.
     *
     * @param Request $request The authenticated request
     * @return JsonResponse The user's profile data (name, email, etc.)
     */
    public function user(Request $request): JsonResponse
    {
        return response()->json($request->user());
    }
}
