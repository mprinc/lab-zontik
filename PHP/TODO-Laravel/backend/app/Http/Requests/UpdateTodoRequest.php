<?php

/**
 * @file UpdateTodoRequest.php
 * @description Validation rules for updating an existing todo.
 *
 * Unlike StoreTodoRequest, all fields are optional here because
 * an update might only change the title, only the status, or both.
 *
 * The 'sometimes' rule means: "only validate this field IF it's present
 * in the request". If the field is not sent at all, skip validation for it.
 */

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;

class UpdateTodoRequest extends FormRequest
{
    /**
     * @brief Allow authenticated users to attempt todo updates.
     *
     * The actual ownership check happens in TodoPolicy::update(),
     * called via Gate::authorize() in the controller.
     *
     * @return bool Always true — auth middleware + policy handle access
     */
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @brief Define the validation rules for updating a todo.
     *
     * LARAVEL CONCEPT — 'sometimes' Rule:
     * 'sometimes' means "apply these validation rules only if the field
     * is present in the request". Without 'sometimes', a missing field
     * would pass validation (because it's not 'required'), but the
     * remaining rules wouldn't run at all.
     *
     * With 'sometimes':
     * - { }                    → valid (no fields to validate)
     * - { "title": "new" }     → validates title only
     * - { "completed": true }  → validates completed only
     * - { "title": "" }        → FAILS (string but empty? depends on 'max:255')
     * - { "completed": "abc" } → FAILS (not a boolean)
     *
     * @return array<string, array<string>> Validation rules keyed by field name
     */
    public function rules(): array
    {
        return [
            /** Title: optional, but if provided must be a non-empty string ≤ 255 chars */
            'title' => ['sometimes', 'string', 'max:255'],

            /** Completed: optional, but if provided must be a boolean (true/false) */
            'completed' => ['sometimes', 'boolean'],
        ];
    }
}
