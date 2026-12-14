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
import { MagentoEvent } from "./types";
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
export declare function processEvent(event: MagentoEvent): Promise<void>;
