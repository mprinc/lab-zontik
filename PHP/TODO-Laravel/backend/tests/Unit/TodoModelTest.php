<?php

/**
 * @file TodoModelTest.php
 * @description Unit tests for the Todo model's relationships, casts, and scopes.
 *
 * These tests verify the model's behavior in isolation:
 * - Relationship definitions (belongsTo User)
 * - Type casting (completed as boolean)
 * - Query scopes (active, completed)
 *
 * Unit tests are faster than feature tests because they test
 * individual components, not the full HTTP request lifecycle.
 */

namespace Tests\Unit;

use App\Models\Todo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TodoModelTest extends TestCase
{
    use RefreshDatabase;

    /**
     * @brief Verify that a todo belongs to a user (relationship test).
     *
     * Creates a todo with an associated user and checks that the
     * relationship accessor ($todo->user) returns the correct user.
     */
    public function test_todo_belongs_to_user(): void
    {
        $user = User::factory()->create();
        $todo = Todo::factory()->for($user)->create();

        /**
         * $todo->user accesses the belongsTo relationship defined in Todo::user().
         * It should return the User model instance associated via user_id.
         */
        $this->assertInstanceOf(User::class, $todo->user);
        $this->assertEquals($user->id, $todo->user->id);
    }

    /**
     * @brief Verify that the 'completed' field is cast to boolean.
     *
     * SQLite stores booleans as 0/1 integers. The model's $casts
     * should convert these to proper PHP booleans (true/false).
     */
    public function test_completed_cast_returns_boolean(): void
    {
        $todo = Todo::factory()->create(['completed' => false]);

        /**
         * assertIsBool() verifies the value is a PHP boolean type,
         * not an integer (0/1) which is what SQLite stores.
         */
        $this->assertIsBool($todo->completed);
        $this->assertFalse($todo->completed);

        $completedTodo = Todo::factory()->completed()->create();
        $this->assertIsBool($completedTodo->completed);
        $this->assertTrue($completedTodo->completed);
    }

    /**
     * @brief Verify that the 'active' scope excludes completed todos.
     *
     * The scopeActive() method adds WHERE completed = false to the query.
     */
    public function test_active_scope_excludes_completed_todos(): void
    {
        $user = User::factory()->create();

        /** Create 2 active and 1 completed todo */
        Todo::factory()->count(2)->for($user)->create(['completed' => false]);
        Todo::factory()->for($user)->completed()->create();

        /**
         * Todo::active() calls scopeActive() which filters to completed = false.
         * The result should contain only the 2 active todos.
         */
        $activeTodos = Todo::active()->get();

        $this->assertCount(2, $activeTodos);
        $activeTodos->each(function (Todo $todo) {
            $this->assertFalse($todo->completed);
        });
    }

    /**
     * @brief Verify that the 'completed' scope excludes active todos.
     *
     * The scopeCompleted() method adds WHERE completed = true to the query.
     */
    public function test_completed_scope_excludes_active_todos(): void
    {
        $user = User::factory()->create();

        /** Create 1 active and 3 completed todos */
        Todo::factory()->for($user)->create(['completed' => false]);
        Todo::factory()->count(3)->for($user)->completed()->create();

        $completedTodos = Todo::completed()->get();

        $this->assertCount(3, $completedTodos);
        $completedTodos->each(function (Todo $todo) {
            $this->assertTrue($todo->completed);
        });
    }
}
