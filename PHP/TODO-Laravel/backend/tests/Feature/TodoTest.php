<?php

/**
 * @file TodoTest.php
 * @description Feature tests for todo CRUD operations and authorization.
 *
 * Tests cover:
 * 1. Creating todos (with validation)
 * 2. Listing todos (with filtering)
 * 3. Viewing a single todo
 * 4. Updating todos
 * 5. Deleting todos
 * 6. Toggling completion status
 * 7. Authorization (user cannot access another user's todos)
 *
 * Each test uses factory-created users and todos for fresh, isolated state.
 */

namespace Tests\Feature;

use App\Models\Todo;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class TodoTest extends TestCase
{
    use RefreshDatabase;

    // ================================================================
    // Create Tests
    // ================================================================

    /**
     * @brief Verify that an authenticated user can create a todo.
     */
    public function test_authenticated_user_can_create_todo(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/todos', ['title' => 'Buy groceries']);

        $response
            ->assertStatus(201)
            ->assertJsonPath('data.title', 'Buy groceries')
            ->assertJsonPath('data.completed', false);

        /** Verify the todo was saved to the database with correct ownership */
        $this->assertDatabaseHas('todos', [
            'title' => 'Buy groceries',
            'user_id' => $user->id,
        ]);
    }

    /**
     * @brief Verify that creating a todo without a title fails validation.
     */
    public function test_creating_todo_requires_title(): void
    {
        $user = User::factory()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->postJson('/api/todos', []);

        $response
            ->assertStatus(422)
            ->assertJsonValidationErrors(['title']);
    }

    // ================================================================
    // List Tests
    // ================================================================

    /**
     * @brief Verify that a user can list their todos.
     */
    public function test_authenticated_user_can_list_their_todos(): void
    {
        $user = User::factory()->create();

        /**
         * Create 3 todos for this user using the factory.
         * ->for($user) sets user_id to this user's ID.
         * ->count(3) creates 3 records.
         */
        Todo::factory()->count(3)->for($user)->create();

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/todos');

        $response
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');
    }

    /**
     * @brief Verify that a user cannot see another user's todos.
     *
     * This is the core AUTHORIZATION test — even though both users'
     * todos exist in the same database table, each user should only
     * see their own todos.
     */
    public function test_user_cannot_see_other_users_todos(): void
    {
        $user1 = User::factory()->create();
        $user2 = User::factory()->create();

        /** Create todos for user2 */
        Todo::factory()->count(3)->for($user2)->create();

        /** User1 should see 0 todos (user2's todos are hidden) */
        $response = $this->actingAs($user1, 'sanctum')
            ->getJson('/api/todos');

        $response
            ->assertStatus(200)
            ->assertJsonCount(0, 'data');
    }

    // ================================================================
    // Show (Single Todo) Tests
    // ================================================================

    /**
     * @brief Verify that a user can view their own single todo.
     */
    public function test_user_can_view_single_todo(): void
    {
        $user = User::factory()->create();
        $todo = Todo::factory()->for($user)->create(['title' => 'Test todo']);

        $response = $this->actingAs($user, 'sanctum')
            ->getJson("/api/todos/{$todo->id}");

        $response
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'Test todo');
    }

    /**
     * @brief Verify that a user cannot view another user's todo.
     *
     * Even if the user knows the todo ID, they should get 403 Forbidden
     * because the TodoPolicy::view() check fails.
     */
    public function test_user_cannot_view_other_users_todo(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $todo = Todo::factory()->for($owner)->create();

        $response = $this->actingAs($intruder, 'sanctum')
            ->getJson("/api/todos/{$todo->id}");

        $response->assertStatus(403);
    }

    // ================================================================
    // Update Tests
    // ================================================================

    /**
     * @brief Verify that a user can update their own todo.
     */
    public function test_user_can_update_own_todo(): void
    {
        $user = User::factory()->create();
        $todo = Todo::factory()->for($user)->create(['title' => 'Old title']);

        $response = $this->actingAs($user, 'sanctum')
            ->putJson("/api/todos/{$todo->id}", ['title' => 'New title']);

        $response
            ->assertStatus(200)
            ->assertJsonPath('data.title', 'New title');

        /** Verify the database was actually updated */
        $this->assertDatabaseHas('todos', [
            'id' => $todo->id,
            'title' => 'New title',
        ]);
    }

    /**
     * @brief Verify that a user cannot update another user's todo.
     */
    public function test_user_cannot_update_other_users_todo(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $todo = Todo::factory()->for($owner)->create();

        $response = $this->actingAs($intruder, 'sanctum')
            ->putJson("/api/todos/{$todo->id}", ['title' => 'Hacked!']);

        $response->assertStatus(403);
    }

    // ================================================================
    // Delete Tests
    // ================================================================

    /**
     * @brief Verify that a user can delete their own todo.
     */
    public function test_user_can_delete_own_todo(): void
    {
        $user = User::factory()->create();
        $todo = Todo::factory()->for($user)->create();

        $response = $this->actingAs($user, 'sanctum')
            ->deleteJson("/api/todos/{$todo->id}");

        /** HTTP 204 = No Content (successful deletion, no response body) */
        $response->assertStatus(204);

        /**
         * assertDatabaseMissing() verifies the row no longer exists.
         * This confirms the todo was actually deleted from the database.
         */
        $this->assertDatabaseMissing('todos', ['id' => $todo->id]);
    }

    /**
     * @brief Verify that a user cannot delete another user's todo.
     */
    public function test_user_cannot_delete_other_users_todo(): void
    {
        $owner = User::factory()->create();
        $intruder = User::factory()->create();
        $todo = Todo::factory()->for($owner)->create();

        $response = $this->actingAs($intruder, 'sanctum')
            ->deleteJson("/api/todos/{$todo->id}");

        $response->assertStatus(403);

        /** The todo should still exist — deletion was denied */
        $this->assertDatabaseHas('todos', ['id' => $todo->id]);
    }

    // ================================================================
    // Toggle Tests
    // ================================================================

    /**
     * @brief Verify that toggling changes a todo from incomplete to complete.
     */
    public function test_user_can_toggle_todo_completion(): void
    {
        $user = User::factory()->create();

        /** Create an incomplete todo (completed = false, which is the factory default) */
        $todo = Todo::factory()->for($user)->create(['completed' => false]);

        /** First toggle: false → true */
        $response = $this->actingAs($user, 'sanctum')
            ->patchJson("/api/todos/{$todo->id}/toggle");

        $response
            ->assertStatus(200)
            ->assertJsonPath('data.completed', true);

        /** Second toggle: true → false */
        $response = $this->actingAs($user, 'sanctum')
            ->patchJson("/api/todos/{$todo->id}/toggle");

        $response
            ->assertStatus(200)
            ->assertJsonPath('data.completed', false);
    }

    // ================================================================
    // Filter Tests
    // ================================================================

    /**
     * @brief Verify that ?filter=active returns only uncompleted todos.
     */
    public function test_filter_returns_only_active_todos(): void
    {
        $user = User::factory()->create();

        /** Create 2 active and 1 completed todo */
        Todo::factory()->count(2)->for($user)->create(['completed' => false]);
        Todo::factory()->for($user)->completed()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/todos?filter=active');

        $response
            ->assertStatus(200)
            ->assertJsonCount(2, 'data');
    }

    /**
     * @brief Verify that ?filter=completed returns only completed todos.
     */
    public function test_filter_returns_only_completed_todos(): void
    {
        $user = User::factory()->create();

        /** Create 2 active and 3 completed todos */
        Todo::factory()->count(2)->for($user)->create(['completed' => false]);
        Todo::factory()->count(3)->for($user)->completed()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/todos?filter=completed');

        $response
            ->assertStatus(200)
            ->assertJsonCount(3, 'data');
    }

    /**
     * @brief Verify that ?filter=all (or no filter) returns all todos.
     */
    public function test_filter_all_returns_all_todos(): void
    {
        $user = User::factory()->create();

        Todo::factory()->count(2)->for($user)->create(['completed' => false]);
        Todo::factory()->count(3)->for($user)->completed()->create();

        $response = $this->actingAs($user, 'sanctum')
            ->getJson('/api/todos?filter=all');

        $response
            ->assertStatus(200)
            ->assertJsonCount(5, 'data');
    }
}
