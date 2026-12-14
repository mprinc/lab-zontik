<?php

/**
 * @file User.php
 * @description Eloquent model representing an authenticated user.
 *
 * In Laravel, every database table gets a "Model" class that acts as both:
 * 1. A data structure (like a TypeScript interface/class)
 * 2. A query builder (like Prisma's client — User::where(...)->get())
 *
 * This is the ORM (Object-Relational Mapping) pattern. Instead of writing
 * raw SQL, you work with PHP objects. The model name maps to a table name
 * by convention: "User" model → "users" table (lowercase, plural).
 *
 * LARAVEL CONCEPT — Traits:
 * PHP traits are like TypeScript mixins or Python multiple inheritance.
 * They add methods to a class without traditional inheritance.
 * - HasFactory: adds the factory() static method for creating test data
 * - Notifiable: adds methods for sending notifications (email, SMS, etc.)
 * - HasApiTokens: adds Sanctum methods for API token authentication
 *
 * LARAVEL CONCEPT — PHP Attributes (#[...]):
 * PHP 8 attributes are like TypeScript decorators (@Fillable).
 * #[Fillable] defines which fields can be mass-assigned (security feature).
 * #[Hidden] defines which fields are excluded from JSON serialization.
 */

namespace App\Models;

use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

/**
 * #[Fillable]: Only these fields can be set via mass assignment
 * (e.g., User::create(['name' => '...', 'email' => '...'])).
 * This prevents attackers from injecting fields like 'is_admin' into a form.
 * Equivalent to Mongoose's Schema definition controlling which fields exist.
 *
 * #[Hidden]: These fields are excluded when the model is converted to JSON.
 * This prevents passwords and tokens from leaking into API responses.
 * Equivalent to using `select: false` in Mongoose schema fields.
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /**
     * HasFactory: Enables User::factory() for creating test instances with Faker data.
     * Notifiable: Adds notification methods (not used here, but Laravel expects it).
     * HasApiTokens: Adds Sanctum's createToken(), currentAccessToken(), tokens() methods.
     *   - createToken('name') generates a new API token (returns plainTextToken + model)
     *   - currentAccessToken() gets the token used in the current request
     *   - tokens() returns all tokens for this user
     *
     * @use HasFactory<UserFactory> tells static analysis tools which factory class to use
     */
    /** @use HasFactory<UserFactory> */
    use HasFactory, HasApiTokens, Notifiable;

    /**
     * @brief Define how database columns are cast to PHP types.
     *
     * LARAVEL CONCEPT — Casts:
     * Database stores everything as strings/numbers. Casts tell Laravel
     * to automatically convert these to proper PHP types:
     * - 'datetime' → Carbon date object (like moment.js or dayjs)
     * - 'hashed' → automatically bcrypt-hashes the value when set
     *
     * So when you do `$user->password = 'secret'`, Laravel automatically
     * hashes it before saving to the database. You never store plaintext.
     *
     * Equivalent to Mongoose schema types with custom setters/getters.
     *
     * @return array<string, string> Map of column name → cast type
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    /**
     * @brief Define the one-to-many relationship: one user has many todos.
     *
     * LARAVEL CONCEPT — Eloquent Relationships:
     * Instead of writing JOIN queries, you define relationships as methods.
     * Then you can access $user->todos to get all todos for that user,
     * or $user->todos()->where('completed', false)->get() to query them.
     *
     * hasMany(Todo::class) means:
     * "This user has many Todo records where todos.user_id = users.id"
     *
     * Laravel infers the foreign key name from the model name:
     * User model → user_id foreign key (lowercase model name + _id).
     *
     * Equivalent to Prisma's: user User @relation(fields: [userId], references: [id])
     *
     * @return HasMany<Todo, $this> The relationship query builder
     */
    public function todos(): HasMany
    {
        return $this->hasMany(Todo::class);
    }
}
