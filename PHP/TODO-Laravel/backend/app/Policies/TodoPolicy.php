<?php

/**
 * @file TodoPolicy.php
 * @description Authorization rules for todo operations.
 *
 * LARAVEL CONCEPT — Policies:
 * A Policy is a class that organizes authorization logic for a specific model.
 * Each method in the policy corresponds to an action (view, update, delete).
 * The method receives the authenticated User and the model instance, and
 * returns true (allowed) or false (denied → 403 Forbidden).
 *
 * Policies are Laravel's equivalent of:
 * - CASL abilities in Node.js: can('update', todo)
 * - Custom guard middleware in Express: if (todo.userId !== req.user.id) ...
 * - Django permissions: has_perm('change_todo')
 *
 * HOW LARAVEL DISCOVERS POLICIES:
 * Laravel uses naming conventions to auto-discover policies:
 * - Model: App\Models\Todo
 * - Policy: App\Policies\TodoPolicy (model name + "Policy")
 *
 * When you call Gate::authorize('view', $todo), Laravel:
 * 1. Sees $todo is a Todo model
 * 2. Looks for App\Policies\TodoPolicy
 * 3. Calls the view() method on that policy
 * 4. If it returns false, throws AuthorizationException (→ 403 JSON response)
 *
 * AUTHORIZATION vs AUTHENTICATION:
 * - Authentication = "WHO are you?" (handled by Sanctum/middleware)
 * - Authorization = "WHAT can you do?" (handled by Policies)
 *
 * In our app, the authorization rule is simple: you can only manage YOUR OWN todos.
 * We check this by comparing the authenticated user's ID with the todo's user_id.
 */

namespace App\Policies;

use App\Models\Todo;
use App\Models\User;

class TodoPolicy
{
    /**
     * @brief Can this user view the given todo?
     *
     * Only the owner (the user who created the todo) can view it.
     *
     * @param User $user The authenticated user (injected automatically by Laravel)
     * @param Todo $todo The todo being accessed
     * @return bool True if the user owns this todo
     */
    public function view(User $user, Todo $todo): bool
    {
        /**
         * Compare the authenticated user's ID with the todo's owner ID.
         * === is strict equality (same value AND same type).
         *
         * If this returns false, Laravel throws AuthorizationException,
         * which is rendered as a 403 JSON response in API mode.
         */
        return $user->id === $todo->user_id;
    }

    /**
     * @brief Can this user update the given todo?
     *
     * Same rule as view — only the owner can update.
     *
     * @param User $user The authenticated user
     * @param Todo $todo The todo being updated
     * @return bool True if the user owns this todo
     */
    public function update(User $user, Todo $todo): bool
    {
        return $user->id === $todo->user_id;
    }

    /**
     * @brief Can this user delete the given todo?
     *
     * Same rule as view — only the owner can delete.
     *
     * @param User $user The authenticated user
     * @param Todo $todo The todo being deleted
     * @return bool True if the user owns this todo
     */
    public function delete(User $user, Todo $todo): bool
    {
        return $user->id === $todo->user_id;
    }
}
