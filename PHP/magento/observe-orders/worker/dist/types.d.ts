/**
 * @file types.ts
 * @description Central type definitions for the Magento-to-KnAllEdge worker service.
 *
 * This file contains all TypeScript interfaces used across the worker,
 * including Magento event structures received from RabbitMQ and KnAllEdge
 * knowledge-base entities (KNode, KEdge) sent to the KnAllEdge API.
 */
/**
 * Represents a single customer record attached to a Magento event.
 */
export interface MagentoCustomer {
    /** Magento internal customer ID */
    id: number;
    /** Customer email address — used as unique lookup key in KnAllEdge */
    email: string;
    /** Customer first name */
    firstname: string;
    /** Customer last name */
    lastname: string;
}
/**
 * Represents a single product line-item within a Magento order event.
 */
export interface MagentoProduct {
    /** Magento internal product ID */
    id: number;
    /** Stock Keeping Unit — used as unique lookup key in KnAllEdge */
    sku: string;
    /** Human-readable product name */
    name: string;
    /** Unit price of the product at the time of the event */
    price: number;
    /** Quantity ordered */
    qty: number;
}
/**
 * Top-level message payload consumed from the RabbitMQ queue.
 *
 * Each message represents a single Magento commerce event (e.g. order placed,
 * order completed) together with the customer and product data involved.
 */
export interface MagentoEvent {
    /** Type of event, e.g. "order_placed", "order_complete" */
    event_type: string;
    /** ISO-8601 timestamp of when the event occurred in Magento */
    timestamp: string;
    /** Customer associated with this event */
    customer: MagentoCustomer;
    /** List of products involved in this event */
    products: MagentoProduct[];
    /** Magento order ID (e.g. "000000012") */
    order_id: string;
    /** Monetary total of the order */
    order_total: number;
}
/**
 * A knowledge-graph node (KNode) in the KnAllEdge system.
 *
 * Nodes represent entities such as users, products, or events.
 * The `type` field determines the semantic category, while `dataContent`
 * holds an arbitrary JSON payload specific to that category.
 */
export interface KNode {
    /** Unique identifier assigned by the KnAllEdge backend (MongoDB ObjectId) */
    _id: string;
    /** Human-readable name / label for this node */
    name: string;
    /** Semantic type, e.g. "rima.user", "magento.product", "magento.event" */
    type: string;
    /** Arbitrary JSON payload carrying domain-specific data for this node */
    dataContent: Record<string, unknown>;
    /** ID of the user (iAmId) who owns / created this node */
    iAmId: string;
    /** Whether the node is publicly visible */
    isPublic: boolean;
    /** ISO-8601 creation timestamp */
    createdAt: string;
    /** ISO-8601 last-update timestamp */
    updatedAt: string;
}
/**
 * A knowledge-graph edge (KEdge) in the KnAllEdge system.
 *
 * Edges represent directed relationships between two KNodes, e.g.
 * "event --actor--> user" or "event --product--> product".
 */
export interface KEdge {
    /** Unique identifier assigned by the KnAllEdge backend (MongoDB ObjectId) */
    _id: string;
    /** Human-readable name / label for this edge */
    name: string;
    /** Semantic type, e.g. "magento.event.actor", "magento.event.product" */
    type: string;
    /** The _id of the source KNode (edge originates here) */
    sourceId: string;
    /** The _id of the target KNode (edge points here) */
    targetId: string;
    /** Arbitrary JSON payload carrying domain-specific data for this edge */
    dataContent: Record<string, unknown>;
    /** ID of the user (iAmId) who owns / created this edge */
    iAmId: string;
    /** Whether the edge is publicly visible */
    isPublic: boolean;
    /** ISO-8601 creation timestamp */
    createdAt: string;
    /** ISO-8601 last-update timestamp */
    updatedAt: string;
}
/**
 * Generic wrapper returned by every KnAllEdge API endpoint.
 *
 * @template T - The shape of the `data` payload (e.g. KNode, KNode[], KEdge)
 */
export interface KnAllEdgeResponse<T> {
    /** Whether the API call succeeded */
    success: boolean;
    /** The response payload — its shape depends on the endpoint */
    data: T;
    /** Optional error information when `success` is false */
    error?: {
        /** Machine-readable error code */
        code: string;
        /** Human-readable error message */
        message: string;
    };
}
