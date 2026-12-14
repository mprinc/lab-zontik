<?php

/**
 * @file TodoResource.php
 * @description JSON transformation layer for Todo models.
 *
 * LARAVEL CONCEPT — API Resources:
 * An API Resource is a transformation layer between your Eloquent model
 * and the JSON response sent to the frontend. It controls exactly which
 * fields are included and how they're formatted.
 *
 * Why not just return the model directly?
 * 1. Security: models might have fields you don't want to expose
 * 2. Consistency: control the exact format (e.g., date formatting)
 * 3. Decoupling: database schema can change without breaking the API
 * 4. Transformation: rename fields, compute derived values, etc.
 *
 * Equivalent to:
 * - DTO (Data Transfer Object) in NestJS: class TodoResponseDto { ... }
 * - Serializer in Django REST Framework
 * - A manual mapping function: function serializeTodo(todo) { return { ... }; }
 *
 * USAGE:
 * - Single item: new TodoResource($todo) → { "data": { ... } }
 * - Collection: TodoResource::collection($todos) → { "data": [{ ... }, ...] }
 *
 * The "data" wrapper is Laravel's convention for JSON:API-style responses.
 */

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class TodoResource extends JsonResource
{
    /**
     * @brief Transform the Todo model into a JSON-serializable array.
     *
     * This method is called automatically when the resource is converted to JSON.
     * $this refers to the underlying Todo model (via the __get magic method).
     * So $this->id is actually $todo->id, $this->title is $todo->title, etc.
     *
     * LARAVEL CONCEPT — Carbon Dates:
     * $this->created_at and $this->updated_at are Carbon instances
     * (PHP's equivalent of moment.js/dayjs). toISOString() converts them
     * to ISO-8601 format: "2024-01-15T10:30:00.000000Z"
     *
     * This ensures the frontend always receives dates in a consistent,
     * timezone-independent format that JavaScript's Date constructor understands.
     *
     * @param Request $request The current HTTP request (useful for conditional fields)
     * @return array<string, mixed> The formatted JSON structure
     */
    public function toArray(Request $request): array
    {
        return [
            /** @var int Unique identifier — database auto-increment primary key */
            'id' => $this->id,

            /** @var string The todo text/description */
            'title' => $this->title,

            /** @var bool Whether this todo has been completed */
            'completed' => $this->completed,

            /** @var string ISO-8601 timestamp when the todo was created */
            'created_at' => $this->created_at->toISOString(),

            /** @var string ISO-8601 timestamp when the todo was last modified */
            'updated_at' => $this->updated_at->toISOString(),
        ];
    }
}
