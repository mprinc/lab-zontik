<?php

/**
 * @file LoginRequest.php
 * @description Validation rules for user login.
 *
 * This FormRequest validates that the login request contains
 * a valid email and a non-empty password before the controller processes it.
 *
 * Note: This only validates the REQUEST FORMAT, not whether the credentials
 * are correct. The actual credential verification (password check) happens
 * in AuthController::login().
 */

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class LoginRequest extends FormRequest
{
    /**
     * @brief Allow any unauthenticated user to attempt login.
     *
     * @return bool Always true — login is a public endpoint
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @brief Define the validation rules for login.
     *
     * Note: We don't use 'unique:users' here because the email should
     * ALREADY exist in the database — we're logging in, not registering.
     * We also don't need 'confirmed' because there's no password_confirmation
     * field during login — the user already knows their password.
     *
     * @return array<string, array<string>> Validation rules keyed by field name
     */
    public function rules(): array
    {
        return [
            /** Email: required and must be a valid email format */
            'email' => ['required', 'string', 'email'],

            /** Password: required and must be a string (no min length check at login) */
            'password' => ['required', 'string'],
        ];
    }
}
