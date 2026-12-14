<?php

/**
 * @file TodoFactory.php
 * @description Factory for generating fake Todo records in tests and seeders.
 *
 * LARAVEL CONCEPT — Model Factories:
 * Factories define "recipes" for creating model instances with fake data.
 * They use the Faker library (like faker.js in Node.js) to generate
 * realistic-looking test data.
 *
 * Instead of manually creating test data in every test:
 *   $todo = Todo::create(['title' => 'Test', 'user_id' => 1, 'completed' => false]);
 *
 * You use the factory:
 *   $todo = Todo::factory()->create();                      // one todo with fake data
 *   $todos = Todo::factory()->count(5)->create();           // five todos
 *   $done = Todo::factory()->completed()->create();         // a completed todo
 *   $userTodos = Todo::factory()->count(3)->for($user)->create();  // 3 todos for a specific user
 *
 * Equivalent to:
 * - TypeScript: createMockTodo() factory function
 * - Python/pytest: @pytest.fixture or factory_boy
 * - The testing instruction's recommendation of factory functions for fresh state
 */

namespace Database\Factories;

use App\Models\Todo;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Todo>
 */
class TodoFactory extends Factory
{
    /**
     * @brief Define the default state for a new Todo.
     *
     * This method returns the default attribute values used when creating
     * a Todo via the factory. Every call to Todo::factory()->create()
     * uses these values (unless overridden).
     *
     * LARAVEL CONCEPT — fake() Helper:
     * fake() is a shorthand for Faker\Generator. It provides hundreds of
     * methods for generating realistic fake data:
     * - fake()->sentence(4) → "Buy fresh groceries today."
     * - fake()->name() → "John Smith"
     * - fake()->email() → "john@example.com"
     *
     * LARAVEL CONCEPT — User::factory():
     * Passing User::factory() as the user_id value tells Laravel:
     * "If no user is specified, create a new User automatically."
     * This ensures every Todo has a valid user_id foreign key.
     *
     * @return array<string, mixed> Default attribute values for a Todo
     */
    public function definition(): array
    {
        return [
            /**
             * If no user is specified (e.g., Todo::factory()->create()),
             * Laravel auto-creates a User via UserFactory.
             *
             * If a user IS specified (e.g., Todo::factory()->for($user)->create()),
             * this default is overridden and the specified user's ID is used.
             */
            'user_id' => User::factory(),

            /**
             * Generate a random sentence with ~4 words for the todo title.
             * Example: "Walk the friendly dog."
             */
            'title' => fake()->sentence(4),

            /** Default to not completed (same as the migration default) */
            'completed' => false,
        ];
    }

    /**
     * @brief State: create a completed todo.
     *
     * LARAVEL CONCEPT — Factory States:
     * States are named modifiers that override specific attributes.
     * They let you express intent clearly in tests:
     *   Todo::factory()->completed()->create()
     * instead of:
     *   Todo::factory()->create(['completed' => true])
     *
     * The $this->state() method returns a new factory instance with
     * the overridden values. The original factory is not modified
     * (factory methods are immutable — each call returns a new copy).
     *
     * @return static A new factory instance configured for completed todos
     */
    public function completed(): static
    {
        return $this->state(['completed' => true]);
    }
}
