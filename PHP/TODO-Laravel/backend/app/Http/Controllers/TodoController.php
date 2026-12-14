<?php

/**
 * @file TodoController.php
 * @description Handles all CRUD operations for todo items.
 *
 * This controller implements RESTful endpoints:
 * - index:   GET    /api/todos          → list all todos (with optional filter)
 * - store:   POST   /api/todos          → create a new todo
 * - show:    GET    /api/todos/{todo}   → get a single todo
 * - update:  PUT    /api/todos/{todo}   → update a todo
 * - destroy: DELETE /api/todos/{todo}   → delete a todo
 * - toggle:  PATCH  /api/todos/{todo}/toggle → toggle completed status
 *
 * AUTHORIZATION:
 * Every method checks that the authenticated user owns the todo via Gate::authorize().
 * This delegates to TodoPolicy (app/Policies/TodoPolicy.php) which compares user IDs.
 * If the check fails, Laravel automatically returns a 403 Forbidden response.
 *
 * LARAVEL CONCEPT — Route Model Binding:
 * When a route has {todo} parameter and the method has `Todo $todo` type hint,
 * Laravel automatically looks up the Todo by ID from the URL.
 * If the todo doesn't exist, Laravel returns 404 before the method even runs.
 *
 * Equivalent to Express middleware that does:
 *   const todo = await Todo.findById(req.params.id);
 *   if (!todo) return res.status(404).json({ message: 'Not found' });
 */

namespace App\Http\Controllers;

use App\Http\Requests\StoreTodoRequest;
use App\Http\Requests\UpdateTodoRequest;
use App\Http\Resources\TodoResource;
use App\Models\Todo;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;
use Illuminate\Support\Facades\Gate;

class TodoController extends Controller
{
    /**
     * @brief List all todos for the authenticated user, with optional filtering.
     *
     * Query parameters:
     * - ?filter=all       → return all todos (default)
     * - ?filter=active    → return only uncompleted todos
     * - ?filter=completed → return only completed todos
     *
     * LARAVEL CONCEPT — Eloquent Query Building:
     * $request->user()->todos() starts a query scoped to this user's todos.
     * Then we chain scope methods (->active(), ->completed()) to filter.
     * Finally ->latest()->get() orders by created_at DESC and executes.
     *
     * This generates SQL like:
     *   SELECT * FROM todos WHERE user_id = 1 AND completed = false ORDER BY created_at DESC
     *
     * LARAVEL CONCEPT — API Resources (TodoResource::collection):
     * Instead of returning raw Eloquent models (which might expose internal fields),
     * we wrap them in TodoResource. This controls exactly what JSON is sent.
     * ::collection() wraps a list of models into { "data": [...] } format.
     *
     * Equivalent to Express: res.json({ data: todos.map(serializeTodo) })
     *
     * @param Request $request The authenticated request with optional ?filter param
     * @return AnonymousResourceCollection JSON array of todo resources
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        /**
         * $request->user()->todos() starts a query builder scoped to this user.
         * It adds WHERE user_id = {current_user_id} automatically.
         * This is how authorization works at the query level — you only ever
         * query YOUR OWN todos, never all todos in the database.
         */
        $query = $request->user()->todos();

        /**
         * $request->query('filter', 'all') gets the ?filter query parameter.
         * The second argument 'all' is the default value if ?filter is not present.
         *
         * Equivalent to: const filter = req.query.filter || 'all';
         */
        $filter = $request->query('filter', 'all');

        /**
         * Apply the appropriate Eloquent scope based on the filter value.
         * active() and completed() are scope methods defined in the Todo model
         * (scopeActive and scopeCompleted — the "scope" prefix is stripped).
         */
        if ($filter === 'active') {
            $query->active();
        } elseif ($filter === 'completed') {
            $query->completed();
        }

        /**
         * ->latest() is a shorthand for ->orderBy('created_at', 'desc').
         * ->get() executes the query and returns a Collection (like an array).
         *
         * TodoResource::collection() wraps each Todo into a TodoResource,
         * which controls the JSON output format.
         */
        $todos = $query->latest()->get();

        return TodoResource::collection($todos);
    }

    /**
     * @brief Create a new todo for the authenticated user.
     *
     * The request body must contain: { "title": "string" }
     * Validation is handled by StoreTodoRequest (see that file).
     *
     * LARAVEL CONCEPT — Creating via Relationship:
     * $request->user()->todos()->create([...]) does two things:
     * 1. Automatically sets user_id to the current user's ID
     * 2. Creates the record in the database
     *
     * This is safer than Todo::create(['user_id' => ..., 'title' => ...])
     * because the user_id comes from the authenticated user, not from input.
     *
     * @param StoreTodoRequest $request Validated request with 'title' field
     * @return TodoResource The newly created todo, wrapped in a resource
     */
    public function store(StoreTodoRequest $request): TodoResource
    {
        /**
         * $request->user()->todos()->create() chains:
         * 1. $request->user()      → get the authenticated User model
         * 2. ->todos()             → get the HasMany relationship query builder
         * 3. ->create([...])       → INSERT with user_id auto-set from relationship
         *
         * $request->validated() returns only the validated fields (just 'title').
         * The 'completed' field defaults to false (from the migration default).
         */
        $todo = $request->user()->todos()->create($request->validated());

        /**
         * Refresh the model from the database to pick up default values.
         * When create() runs, Laravel only knows about the fields you passed.
         * The 'completed' column has a database DEFAULT of false, but the
         * in-memory model doesn't know about that — it would show null.
         * refresh() re-reads the row from the database, filling in all defaults.
         */
        $todo->refresh();

        /**
         * Return the new todo wrapped in a TodoResource.
         * HTTP 201 (Created) is set automatically by Laravel when returning
         * a new resource from a store method.
         */
        return new TodoResource($todo);
    }

    /**
     * @brief Show a single todo by ID.
     *
     * LARAVEL CONCEPT — Route Model Binding:
     * The `Todo $todo` parameter tells Laravel to:
     * 1. Take the {todo} segment from the URL (e.g., /api/todos/5)
     * 2. Run Todo::findOrFail(5) automatically
     * 3. If found, inject the Todo model instance into this method
     * 4. If not found, return 404 before this method even executes
     *
     * Equivalent to Express:
     *   const todo = await Todo.findById(req.params.id);
     *   if (!todo) return res.status(404).json({ message: 'Not found' });
     *
     * AUTHORIZATION:
     * Gate::authorize('view', $todo) checks TodoPolicy::view().
     * If the current user doesn't own this todo, a 403 is returned.
     *
     * @param Todo $todo The todo model, auto-resolved from the URL ID
     * @return TodoResource The todo data, wrapped in a resource
     */
    public function show(Todo $todo): TodoResource
    {
        /**
         * Gate::authorize('view', $todo) calls TodoPolicy::view($user, $todo).
         * - 'view' is the policy method name
         * - $todo is the model instance to check
         * - The authenticated user is passed automatically by Laravel
         *
         * If the policy returns false, Laravel throws AuthorizationException,
         * which is converted to a 403 JSON response.
         *
         * Equivalent to Express middleware:
         *   if (todo.userId !== req.user.id) return res.status(403).json(...)
         */
        Gate::authorize('view', $todo);

        return new TodoResource($todo);
    }

    /**
     * @brief Update a todo's title and/or completed status.
     *
     * The request body can contain:
     * - { "title": "new title" }
     * - { "completed": true }
     * - { "title": "new title", "completed": true }
     *
     * Validation is handled by UpdateTodoRequest.
     *
     * @param UpdateTodoRequest $request Validated request with optional title/completed
     * @param Todo $todo The todo to update (auto-resolved from URL)
     * @return TodoResource The updated todo
     */
    public function update(UpdateTodoRequest $request, Todo $todo): TodoResource
    {
        /** Check that the authenticated user owns this todo */
        Gate::authorize('update', $todo);

        /**
         * $todo->update([...]) updates the model's attributes in the database.
         * It only updates the fields you pass — other fields are unchanged.
         * It also automatically updates the "updated_at" timestamp.
         *
         * $request->validated() returns only validated fields.
         * If only 'title' was sent, only title is updated.
         *
         * Equivalent to:
         *   await prisma.todo.update({ where: { id }, data: req.body });
         */
        $todo->update($request->validated());

        return new TodoResource($todo);
    }

    /**
     * @brief Delete a todo.
     *
     * Returns HTTP 204 (No Content) — the standard response for successful deletion.
     * No response body is needed because the resource no longer exists.
     *
     * @param Todo $todo The todo to delete (auto-resolved from URL)
     * @return JsonResponse Empty response with 204 status
     */
    public function destroy(Todo $todo): JsonResponse
    {
        /** Check that the authenticated user owns this todo */
        Gate::authorize('delete', $todo);

        /**
         * $todo->delete() removes the record from the database.
         * The model instance still exists in memory but is marked as deleted.
         *
         * Equivalent to:
         *   await prisma.todo.delete({ where: { id } });
         */
        $todo->delete();

        /**
         * response()->json(null, 204) returns an empty response with 204 status.
         * 204 No Content is the HTTP standard for "deleted successfully, nothing to return".
         */
        return response()->json(null, 204);
    }

    /**
     * @brief Toggle a todo's completed status.
     *
     * This is a convenience endpoint that flips the completed field.
     * If completed is true, it becomes false, and vice versa.
     * Saves the frontend from having to send the full update payload.
     *
     * @param Todo $todo The todo to toggle (auto-resolved from URL)
     * @return TodoResource The updated todo with toggled completed status
     */
    public function toggle(Todo $todo): TodoResource
    {
        /** Check that the authenticated user owns this todo */
        Gate::authorize('update', $todo);

        /**
         * Toggle the boolean: if completed is true, set to false, and vice versa.
         * The ! operator negates the boolean value.
         *
         * $todo->update([...]) saves the change to the database.
         */
        $todo->update([
            'completed' => !$todo->completed,
        ]);

        return new TodoResource($todo);
    }
}
