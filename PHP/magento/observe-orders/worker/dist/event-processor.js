"use strict";
/**
 * @file event-processor.ts
 * @description Business logic for transforming Magento events into KnAllEdge
 *              knowledge-graph entities (nodes and edges).
 *
 * For every incoming MagentoEvent the processor will:
 *   1. Get or create a user KNode (type: rima.user)
 *   2. Get or create a product KNode for each line-item (type: magento.product)
 *   3. Create an event KNode (type: magento.event)
 *   4. Create edges linking the event to its actor (user) and products
 *   5. For "order_complete" events, create a direct user->product purchased edge
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.processEvent = processEvent;
const knalledge_client_1 = require("./knalledge-client");
/** Singleton KnAllEdge client instance shared by all processing calls */
const client = new knalledge_client_1.KnAllEdgeClient();
/**
 * Main entry point for processing a single Magento event message.
 *
 * Orchestrates the full pipeline: user resolution, product resolution, event
 * node creation, and edge wiring.  Each step is logged so operators can trace
 * the processing flow.
 *
 * @param event - The parsed MagentoEvent payload from the RabbitMQ message.
 * @throws Propagates any KnAllEdge API errors to the caller so the message
 *         can be nacked / retried.
 */
async function processEvent(event) {
    console.log(`[Processor] Processing event "${event.event_type}" for order ${event.order_id}`);
    // ------------------------------------------------------------------
    // Step 1 — Resolve the customer to a KnAllEdge user node
    // ------------------------------------------------------------------
    const userNode = await client.getOrCreateUser(event.customer);
    console.log(`[Processor] User node resolved: ${userNode._id}`);
    // ------------------------------------------------------------------
    // Step 2 — Resolve each product to a KnAllEdge product node
    // ------------------------------------------------------------------
    const productNodes = await resolveProducts(event.products);
    // ------------------------------------------------------------------
    // Step 3 — Create the event node itself
    // ------------------------------------------------------------------
    const eventNode = await createEventNode(event);
    console.log(`[Processor] Event node created: ${eventNode._id}`);
    // ------------------------------------------------------------------
    // Step 4 — Wire the event to the user (actor edge)
    // ------------------------------------------------------------------
    await createEventActorEdge(eventNode, userNode);
    // ------------------------------------------------------------------
    // Step 5 — Wire the event to each product (product edge)
    // ------------------------------------------------------------------
    for (const productNode of productNodes) {
        await createEventProductEdge(eventNode, productNode);
    }
    // ------------------------------------------------------------------
    // Step 6 — For completed orders, create a direct user->product edge
    // ------------------------------------------------------------------
    if (event.event_type === "order_complete") {
        for (let i = 0; i < productNodes.length; i++) {
            await createUserPurchasedEdge(userNode, productNodes[i], event.products[i]);
        }
    }
    console.log(`[Processor] Successfully processed event "${event.event_type}" for order ${event.order_id}`);
}
// ---------------------------------------------------------------------------
// Internal helpers
// ---------------------------------------------------------------------------
/**
 * Resolve an array of Magento products into their corresponding KnAllEdge
 * product KNodes, creating any that do not yet exist.
 *
 * @param products - Array of Magento product line-items.
 * @returns Parallel array of product KNodes in the same order as the input.
 */
async function resolveProducts(products) {
    const nodes = [];
    for (const product of products) {
        const node = await client.getOrCreateProduct(product);
        console.log(`[Processor] Product node resolved for SKU "${product.sku}": ${node._id}`);
        nodes.push(node);
    }
    return nodes;
}
/**
 * Create a KNode representing the Magento event itself.
 *
 * The node's `name` is set to the event type (e.g. "order_placed") and the
 * `dataContent` carries all relevant metadata for later querying.
 *
 * @param event - The original Magento event payload.
 * @returns The newly-created event KNode.
 */
async function createEventNode(event) {
    return client.createNode({
        name: event.event_type,
        type: "magento.event",
        dataContent: {
            eventType: event.event_type,
            timestamp: event.timestamp,
            orderId: event.order_id,
            orderTotal: event.order_total,
        },
    });
}
/**
 * Create a directed edge from the event node to the user node.
 *
 * This "actor" edge answers the question: "Who triggered this event?"
 *
 * @param eventNode - The KNode representing the Magento event.
 * @param userNode  - The KNode representing the customer / user.
 */
async function createEventActorEdge(eventNode, userNode) {
    await client.createEdge({
        name: "actor",
        type: "magento.event.actor",
        sourceId: eventNode._id,
        targetId: userNode._id,
        dataContent: {},
    });
    console.log(`[Processor] Created actor edge: event ${eventNode._id} -> user ${userNode._id}`);
}
/**
 * Create a directed edge from the event node to a product node.
 *
 * This "product" edge answers the question: "Which products were involved in
 * this event?"
 *
 * @param eventNode   - The KNode representing the Magento event.
 * @param productNode - The KNode representing a product line-item.
 */
async function createEventProductEdge(eventNode, productNode) {
    await client.createEdge({
        name: "product",
        type: "magento.event.product",
        sourceId: eventNode._id,
        targetId: productNode._id,
        dataContent: {},
    });
    console.log(`[Processor] Created product edge: event ${eventNode._id} -> product ${productNode._id}`);
}
/**
 * Create (or note) a "purchased" edge from the user directly to a product.
 *
 * This edge is only created for "order_complete" events, representing the
 * fact that the user has successfully purchased this product.  The edge's
 * `dataContent` includes the quantity purchased so that downstream consumers
 * can aggregate purchase counts.
 *
 * @param userNode    - The KNode representing the customer.
 * @param productNode - The KNode representing the purchased product.
 * @param product     - The original Magento product payload (for qty data).
 */
async function createUserPurchasedEdge(userNode, productNode, product) {
    /*
     * Check whether a "purchased" edge already exists between this user and
     * product.  If so, we still create a new edge to record the new purchase
     * (each purchase event gets its own edge for auditability).
     */
    const existingEdges = await client.findEdges({
        type: "magento.user.purchased",
        sourceId: userNode._id,
        targetId: productNode._id,
    });
    if (existingEdges.length > 0) {
        console.log(`[Processor] User ${userNode._id} has previously purchased product ${productNode._id} ` +
            `(${existingEdges.length} existing edge(s)); creating additional purchase edge`);
    }
    await client.createEdge({
        name: "purchased",
        type: "magento.user.purchased",
        sourceId: userNode._id,
        targetId: productNode._id,
        dataContent: {
            qty: product.qty,
            price: product.price,
            sku: product.sku,
        },
    });
    console.log(`[Processor] Created purchased edge: user ${userNode._id} -> product ${productNode._id}`);
}
//# sourceMappingURL=event-processor.js.map