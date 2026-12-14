"use strict";
/**
 * @file knalledge-client.ts
 * @description HTTP client for the KnAllEdge knowledge-base REST API.
 *
 * Provides typed helper methods for creating and querying KNodes and KEdges.
 * Uses axios under the hood and wraps every call in the standard
 * KnAllEdgeResponse envelope, throwing on API-level errors so callers can
 * rely on simple try / catch semantics.
 */
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.KnAllEdgeClient = void 0;
const axios_1 = __importDefault(require("axios"));
const config_1 = require("./config");
/**
 * Client class that encapsulates all interactions with the KnAllEdge API.
 *
 * Instantiate once at application startup and pass to any module that needs
 * access to the knowledge graph.
 */
class KnAllEdgeClient {
    constructor() {
        this.http = axios_1.default.create({
            baseURL: config_1.KNALLEDGE_API_URL,
            headers: { "Content-Type": "application/json" },
            /* 10-second timeout to prevent the worker from hanging on stalled API calls */
            timeout: 10000,
        });
    }
    // -----------------------------------------------------------------------
    // KNode operations
    // -----------------------------------------------------------------------
    /**
     * Create a new KNode in the knowledge graph.
     *
     * @param node - Partial KNode payload; at minimum `name`, `type`, and
     *               `dataContent` should be supplied.
     * @returns The fully-populated KNode as returned by the API.
     * @throws  If the API responds with `success: false` or a network error.
     */
    async createNode(node) {
        const payload = {
            isPublic: true,
            iAmId: config_1.DEFAULT_IAM_ID,
            ...node,
        };
        const { data: response } = await this.http.post("/knodes", payload);
        if (!response.success) {
            throw new Error(`KnAllEdge createNode failed: ${response.error?.message ?? "unknown error"}`);
        }
        return response.data;
    }
    /**
     * Query KNodes using a MongoDB-style filter object.
     *
     * The filter is JSON-encoded and sent as a query-string parameter so that
     * the KnAllEdge API can pass it directly to its Mongo driver.
     *
     * @param filter - MongoDB query object, e.g. `{ type: "rima.user" }`.
     * @returns An array of matching KNodes (may be empty).
     */
    async findNodes(filter) {
        const encodedFilter = encodeURIComponent(JSON.stringify(filter));
        const { data: response } = await this.http.get(`/knodes?filter=${encodedFilter}`);
        if (!response.success) {
            throw new Error(`KnAllEdge findNodes failed: ${response.error?.message ?? "unknown error"}`);
        }
        return response.data;
    }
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
    async findNodeByTypeAndField(type, field, value) {
        const filter = {
            type,
            [`dataContent.${field}`]: value,
        };
        const nodes = await this.findNodes(filter);
        return nodes.length > 0 ? nodes[0] : null;
    }
    // -----------------------------------------------------------------------
    // KEdge operations
    // -----------------------------------------------------------------------
    /**
     * Create a new KEdge (directed relationship) between two KNodes.
     *
     * @param edge - Partial KEdge payload; at minimum `name`, `type`,
     *               `sourceId`, and `targetId` should be supplied.
     * @returns The fully-populated KEdge as returned by the API.
     * @throws  If the API responds with `success: false` or a network error.
     */
    async createEdge(edge) {
        const payload = {
            isPublic: true,
            iAmId: config_1.DEFAULT_IAM_ID,
            ...edge,
        };
        const { data: response } = await this.http.post("/kedges", payload);
        if (!response.success) {
            throw new Error(`KnAllEdge createEdge failed: ${response.error?.message ?? "unknown error"}`);
        }
        return response.data;
    }
    /**
     * Query KEdges using a MongoDB-style filter object.
     *
     * Works identically to {@link findNodes} but operates on the edges
     * collection.
     *
     * @param filter - MongoDB query object, e.g. `{ type: "magento.event.actor" }`.
     * @returns An array of matching KEdges (may be empty).
     */
    async findEdges(filter) {
        const encodedFilter = encodeURIComponent(JSON.stringify(filter));
        const { data: response } = await this.http.get(`/kedges?filter=${encodedFilter}`);
        if (!response.success) {
            throw new Error(`KnAllEdge findEdges failed: ${response.error?.message ?? "unknown error"}`);
        }
        return response.data;
    }
    // -----------------------------------------------------------------------
    // Domain-level helpers — idempotent "get or create" patterns
    // -----------------------------------------------------------------------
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
    async getOrCreateUser(customer) {
        /* Attempt to find an existing user node by email */
        const existing = await this.findNodeByTypeAndField("rima.user", "email", customer.email);
        if (existing) {
            console.log(`[KnAllEdge] Found existing user node for "${customer.email}" (_id: ${existing._id})`);
            return existing;
        }
        /* No match — create a new user node */
        console.log(`[KnAllEdge] Creating new user node for "${customer.email}"`);
        return this.createNode({
            name: `${customer.firstname} ${customer.lastname}`,
            type: "rima.user",
            dataContent: {
                firstName: customer.firstname,
                lastName: customer.lastname,
                email: customer.email,
                magentoId: customer.id,
            },
        });
    }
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
    async getOrCreateProduct(product) {
        /* Attempt to find an existing product node by SKU */
        const existing = await this.findNodeByTypeAndField("magento.product", "sku", product.sku);
        if (existing) {
            console.log(`[KnAllEdge] Found existing product node for SKU "${product.sku}" (_id: ${existing._id})`);
            return existing;
        }
        /* No match — create a new product node */
        console.log(`[KnAllEdge] Creating new product node for SKU "${product.sku}"`);
        return this.createNode({
            name: product.name,
            type: "magento.product",
            dataContent: {
                sku: product.sku,
                name: product.name,
                price: product.price,
                magentoId: product.id,
            },
        });
    }
}
exports.KnAllEdgeClient = KnAllEdgeClient;
//# sourceMappingURL=knalledge-client.js.map