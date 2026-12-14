<?php

/**
 * @file RegisterRequest.php
 * @description Validation rules for user registration.
 *
 * LARAVEL CONCEPT — Form Requests:
 * A FormRequest is a dedicated class for request validation.
 * Instead of writing validation logic inside controllers, you put it here.
 *
 * Benefits:
 * 1. Controllers stay clean (single responsibility)
 * 2. Validation rules are reusable
 * 3. Laravel auto-validates before the controller method runs
 * 4. If validation fails, a 422 JSON response is returned automatically
 *
 * Equivalent to:
 * - Zod schemas in TypeScript: z.object({ name: z.string().min(1) })
 * - Joi schemas in Node.js: Joi.object({ name: Joi.string().required() })
 * - Pydantic models in Python: class RegisterSchema(BaseModel): name: str
 *
 * HOW IT WORKS:
 * 1. Controller type-hints the parameter: register(RegisterRequest $request)
 * 2. Laravel's service container creates a RegisterRequest instance
 * 3. The authorize() method runs — must return true to proceed
 * 4. The rules() method runs — returns validation rules as an array
 * 5. If any rule fails → 422 response with error messages
 * 6. If all rules pass → controller method executes with validated data
 */

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class RegisterRequest extends FormRequest
{
    /**
     * @brief Determine if the user is authorized to make this request.
     *
     * Return true to allow anyone to register (it's a public endpoint).
     * Return false to reject the request with a 403 Forbidden response.
     *
     * For registration, we always return true because anyone can register.
     * Authorization checks for specific resources go in Policies instead.
     *
     * @return bool True if the request is authorized
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @brief Define the validation rules for registration.
     *
     * LARAVEL CONCEPT — Validation Rules:
     * Rules are defined as pipe-separated strings or arrays.
     * Each rule is a constraint that the field must satisfy:
     *
     * - 'required'              → field must be present and not empty
     * - 'string'                → field must be a string type
     * - 'max:255'               → max 255 characters
     * - 'email'                 → must be a valid email format
     * - 'unique:users'          → no other row in "users" table can have this email
     * - 'min:8'                 → minimum 8 characters
     * - 'confirmed'             → requires a matching 'password_confirmation' field
     *
     * The 'confirmed' rule is a Laravel convention: if a field is named "password"
     * and has the 'confirmed' rule, Laravel expects a "password_confirmation" field
     * in the request with the same value. This prevents typos during registration.
     *
     * @return array<string, array<string>> Validation rules keyed by field name
     */
    public function rules(): array
    {
        return [
            /** User's display name: required, string, max 255 chars */
            'name' => ['required', 'string', 'max:255'],

            /** Email: required, valid email format, unique in users table */
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users'],

            /** Password: required, at least 8 chars, must have matching confirmation */
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ];
    }
}
