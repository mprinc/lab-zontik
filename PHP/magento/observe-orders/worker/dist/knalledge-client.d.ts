/**
 * @file knalledge-client.ts
 * @description HTTP client for the KnAllEdge knowledge-base REST API.
 *
 * Provides typed helper methods for creating and querying KNodes and KEdges.
 * Uses axios under the hood and wraps every call in the standard
 * KnAllEdgeResponse envelope, throwing on API-level errors so callers can
 * rely on simple try / catch semantics.
 */
import { KNode, KEdge, MagentoCustomer, MagentoProduct } from "./types";
/**
 * Client class that encapsulates all interactions with the KnAllEdge API.
 *
 * Instantiate once at application startup and pass to any module that needs
 * access to the knowledge graph.
 */
export declare class KnAllEdgeClient {
    /** Pre-configured axios instance with the KnAllEdge base URL */
    private http;
    constructor();
    /**
     * Create a new KNode in the knowledge graph.
     *
     * @param node - Partial KNode payload; at minimum `name`, `type`, and
     *               `dataContent` should be supplied.
     * @returns The fully-populated KNode as returned by the API.
     * @throws  If the API responds with `success: false` or a network error.
     */
    createNode(node: Partial<KNode>): Promise<KNode>;
    /**
     * Query KNodes using a MongoDB-style filter object.
     *
     * The filter is JSON-encoded and sent as a query-string parameter so that
     * the KnAllEdge API can pass it directly to its Mongo driver.
     *
     * @param filter - MongoDB query object, e.g. `{ type: "rima.user" }`.
     * @returns An array of matching KNodes (may be empty).
     */
    findNodes(filter: object): Promise<KNode[]>;
    /**
     * Convenience helper to find a single KNode by its `type` and a specific
     * field inside `dataContent`.
     *
     * For example, find a `rima.user` whose `dataContent.email` equals a
     * particular address.
     *
     * @param type  - The KNode type to filter on.
     * @param field - The `dataContent` field name to match against.
     * @param value - The expected value of that field.
     * @returns The first matching KNode, or `null` if none was found.
     */
    findNodeByTypeAndField(type: string, field: string, value: unknown): Promise<KNode | null>;
    /**
     * Create a new KEdge (directed relationship) between two KNodes.
     *
     * @param edge - Partial KEdge payload; at minimum `name`, `type`,
     *               `sourceId`, and `targetId` should be supplied.
     * @returns The fully-populated KEdge as returned by the API.
     * @throws  If the API responds with `success: false` or a network error.
     */
    createEdge(edge: Partial<KEdge>): Promise<KEdge>;
    /**
     * Query KEdges using a MongoDB-style filter object.
     *
     * Works identically to {@link findNodes} but operates on the edges
     * collection.
     *
     * @param filter - MongoDB query object, e.g. `{ type: "magento.event.actor" }`.
     * @returns An array of matching KEdges (may be empty).
     */
    findEdges(filter: object): Promise<KEdge[]>;
    /**
     * Retrieve an existing KnAllEdge user node for the given Magento customer,
     * or create one if it does not yet exist.
     *
     * The lookup uses the customer's email address as the unique key, stored
     * inside `dataContent.email` on a node of type `rima.user`.
     *
     * @param customer - Magento customer record from the incoming event.
     * @returns The existing or newly-created user KNode.
     */
    getOrCreateUser(customer: MagentoCustomer): Promise<KNode>;
    /**
     * Retrieve an existing KnAllEdge product node for the given Magento product,
     * or create one if it does not yet exist.
     *
     * The lookup uses the product's SKU as the unique key, stored inside
     * `dataContent.sku` on a node of type `magento.product`.
     *
     * @param product - Magento product record from the incoming event.
     * @returns The existing or newly-created product KNode.
     */
    getOrCreateProduct(product: MagentoProduct): Promise<KNode>;
}
