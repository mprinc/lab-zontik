<?php

/**
 * @file StoreTodoRequest.php
 * @description Validation rules for creating a new todo.
 *
 * Validates that the request contains a non-empty title.
 * The 'completed' field is not required here — it defaults to false
 * in the database migration.
 */

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class StoreTodoRequest extends FormRequest
{
    /**
     * @brief Allow any authenticated user to create a todo.
     *
     * The auth:sanctum middleware already ensures the user is authenticated.
     * So we just return true here — the middleware handles the access control.
     *
     * @return bool Always true — if you've passed auth middleware, you can create
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @brief Define the validation rules for creating a todo.
     *
     * Only 'title' is required. The 'completed' status defaults to false.
     *
     * @return array<string, array<string>> Validation rules keyed by field name
     */
    public function rules(): array
    {
        return [
            /** Todo title: required, must be a string, max 255 chars */
            'title' => ['required', 'string', 'max:255'],
        ];
    }
}
