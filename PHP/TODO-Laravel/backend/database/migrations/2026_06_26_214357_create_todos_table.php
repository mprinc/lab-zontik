<?php

/**
 * @file 2026_06_26_214357_create_todos_table.php
 * @description Database migration that creates the "todos" table.
 *
 * LARAVEL CONCEPT — Migrations:
 * Migrations are version-controlled database schema changes.
 * They're like Prisma Migrate or Knex migrations in Node.js.
 *
 * Each migration has two methods:
 * - up(): applies the change (create table, add column, etc.)
 * - down(): reverses the change (drop table, remove column, etc.)
 *
 * Migrations run in order by their timestamp prefix (2026_06_26_...).
 * Laravel tracks which migrations have run in a "migrations" table.
 *
 * Commands:
 * - `php artisan migrate`          → run all pending migrations
 * - `php artisan migrate:rollback` → undo the last batch
 * - `php artisan migrate:fresh`    → drop ALL tables and re-run all migrations
 *
 * LARAVEL CONCEPT — Anonymous Migration Class:
 * `return new class extends Migration` is an anonymous class (PHP 8 feature).
 * It's like an inline class in TypeScript. Laravel discovers it by requiring
 * the file, which returns the class instance. No need for class names.
 */

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * @brief Create the "todos" table with all required columns.
     *
     * LARAVEL CONCEPT — Schema Builder:
     * Schema::create() is Laravel's database-agnostic way to create tables.
     * The Blueprint object ($table) provides column definition methods.
     * This generates the appropriate SQL for whatever database you're using
     * (SQLite, MySQL, PostgreSQL, etc.).
     *
     * Equivalent to Knex's:
     *   knex.schema.createTable('todos', (table) => { ... })
     *
     * @return void
     */
    public function up(): void
    {
        Schema::create('todos', function (Blueprint $table) {
            /**
             * $table->id() creates a BIGINT auto-incrementing primary key column named "id".
             * This is a shorthand for: $table->bigIncrements('id')
             * Equivalent to: id SERIAL PRIMARY KEY in PostgreSQL
             */
            $table->id();

            /**
             * $table->foreignId('user_id') creates a BIGINT column named "user_id".
             * ->constrained() adds a foreign key constraint pointing to the "users" table.
             *   Laravel infers the table name from the column name: user_id → users.id
             * ->cascadeOnDelete() means: when a user is deleted, all their todos are
             *   automatically deleted too (CASCADE). This prevents orphaned records.
             *
             * Equivalent to Prisma's: userId Int @relation(fields: [userId], references: [id], onDelete: Cascade)
             */
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();

            /**
             * $table->string('title') creates a VARCHAR(255) column.
             * 255 is the default max length for string columns.
             * For longer text, you'd use $table->text('description').
             */
            $table->string('title');

            /**
             * $table->boolean('completed') creates a BOOLEAN column.
             * ->default(false) sets the database-level default value.
             * MySQL stores BOOLEAN as TINYINT(1) (0 = false, 1 = true).
             * The model's $casts converts this back to PHP booleans.
             */
            $table->boolean('completed')->default(false);

            /**
             * $table->timestamps() creates TWO columns:
             * - created_at (TIMESTAMP, nullable) — set when record is created
             * - updated_at (TIMESTAMP, nullable) — updated on every save
             * Laravel manages these automatically — you never set them manually.
             *
             * Equivalent to Prisma's: createdAt DateTime @default(now())
             */
            $table->timestamps();

            /**
             * COMPOSITE INDEX for query optimization.
             *
             * The most common query in this app is:
             *   SELECT * FROM todos WHERE user_id = ? AND completed = ? ORDER BY created_at DESC
             *
             * This composite index covers all three columns in the right order:
             * 1. user_id  — filters to one user's todos (high selectivity)
             * 2. completed — filters by status (used by ?filter=active|completed)
             * 3. created_at — used by ORDER BY created_at DESC (->latest())
             *
             * With this index, MySQL can:
             * - Find the user's todos without a full table scan
             * - Filter by completed status using the index
             * - Return results in created_at order without a filesort
             *
             * This is an example of a "covering index" for the filter query —
             * MySQL can satisfy the entire WHERE + ORDER BY from the index alone.
             *
             * Note: foreignId('user_id')->constrained() already creates a basic
             * index on user_id, but this composite index is more efficient for
             * our specific query pattern. MySQL will use whichever index the
             * query optimizer determines is most efficient.
             *
             * You can verify with: EXPLAIN SELECT * FROM todos WHERE user_id = 1 AND completed = 0 ORDER BY created_at DESC;
             */
            $table->index(['user_id', 'completed', 'created_at'], 'todos_user_filter_idx');
        });
    }

    /**
     * @brief Reverse the migration by dropping the "todos" table.
     *
     * This runs when you execute `php artisan migrate:rollback`.
     * dropIfExists() is safer than drop() — it won't error if the table
     * was already removed (e.g., by a fresh migration).
     *
     * @return void
     */
    public function down(): void
    {
        Schema::dropIfExists('todos');
    }
};
