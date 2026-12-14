<?php

/**
 * @file Todo.php
 * @description Eloquent model representing a single todo item.
 *
 * This model maps to the "todos" database table. Each todo belongs to a user
 * (via the user_id foreign key) and has a title + completed status.
 *
 * LARAVEL CONCEPT — Eloquent Model:
 * An Eloquent model is PHP's equivalent of a Prisma model or Mongoose schema.
 * It defines:
 * - Which fields can be mass-assigned ($fillable / #[Fillable])
 * - How database values are cast to PHP types ($casts)
 * - Relationships to other models (belongsTo, hasMany, etc.)
 * - Query scopes (reusable query fragments like WHERE clauses)
 *
 * Convention: Model name "Todo" → table name "todos" (lowercase, plural).
 * Laravel does this pluralization automatically using English grammar rules.
 */

namespace App\Models;

use Database\Factories\TodoFactory;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class Todo extends Model
{
    /**
     * HasFactory: Enables Todo::factory() for creating test instances.
     * The generic type <TodoFactory> helps static analysis tools.
     *
     * @use HasFactory<TodoFactory>
     */
    /** @use HasFactory<TodoFactory> */
    use HasFactory;

    /**
     * @var array<int, string> Fields that can be mass-assigned.
     *
     * LARAVEL CONCEPT — Mass Assignment Protection:
     * When you do Todo::create(['title' => 'Buy milk', 'completed' => false]),
     * Laravel only allows fields listed in $fillable to be set.
     *
     * Why not include 'user_id'? Because we set it programmatically via the
     * relationship ($user->todos()->create([...])), not from user input.
     * If user_id were fillable, an attacker could create todos for other users
     * by sending { "user_id": 999, "title": "hack" } in the request body.
     *
     * Note: Laravel 11 also supports PHP attributes (#[Fillable([...])]) as
     * seen in User.php, but using the property is the traditional approach.
     * Both work identically — we show both styles for learning purposes.
     */
    protected $fillable = [
        'title',
        'completed',
    ];

    /**
     * @brief Define how database columns are cast to PHP types.
     *
     * SQLite stores booleans as 0/1 integers. Without this cast,
     * $todo->completed would return 0 or 1 instead of true or false.
     * The 'boolean' cast ensures PHP sees it as a proper boolean.
     *
     * @return array<string, string> Map of column name → cast type
     */
    protected function casts(): array
    {
        return [
            'completed' => 'boolean',
        ];
    }

    /**
     * @brief Define the inverse relationship: each todo belongs to one user.
     *
     * LARAVEL CONCEPT — belongsTo Relationship:
     * This is the inverse of User::hasMany(Todo::class).
     * It means "this todo has a user_id column that references the users table".
     *
     * With this defined, you can do:
     * - $todo->user → get the User object who owns this todo
     * - $todo->user->name → get the owner's name
     *
     * Laravel infers: foreign key = user_id, referenced table = users, referenced column = id.
     *
     * Equivalent to Prisma's: todo Todo @relation(fields: [userId], references: [id])
     *
     * @return BelongsTo<User, $this> The relationship query builder
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @brief Query scope: filter to only active (not completed) todos.
     *
     * LARAVEL CONCEPT — Query Scopes:
     * Scopes are reusable query fragments. A method named "scopeXxx"
     * can be called as "->xxx()" on a query builder.
     *
     * Example usage:
     *   Todo::active()->get()         → SELECT * FROM todos WHERE completed = false
     *   $user->todos()->active()->get() → only this user's active todos
     *
     * The "scope" prefix is stripped when calling it. So scopeActive becomes ->active().
     *
     * Equivalent to Mongoose query helpers or Prisma's custom middleware.
     *
     * @param Builder<Todo> $query The query builder instance being modified
     * @return void Modifies the query builder in place (no return needed)
     */
    public function scopeActive(Builder $query): void
    {
        $query->where('completed', false);
    }

    /**
     * @brief Query scope: filter to only completed todos.
     *
     * Example usage:
     *   Todo::completed()->get()       → SELECT * FROM todos WHERE completed = true
     *   $user->todos()->completed()->get() → only this user's completed todos
     *
     * @param Builder<Todo> $query The query builder instance being modified
     * @return void Modifies the query builder in place
     */
    public function scopeCompleted(Builder $query): void
    {
        $query->where('completed', true);
    }
}
