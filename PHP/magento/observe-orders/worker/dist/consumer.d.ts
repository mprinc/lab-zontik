/**
 * @file consumer.ts
 * @description RabbitMQ consumer that listens on the Magento order-events queue,
 *              deserialises each message into a MagentoEvent, and delegates
 *              processing to the event-processor module.
 *
 * Includes automatic reconnection logic: if the connection drops, the consumer
 * waits for a configurable delay and then re-establishes the channel.
 */
/**
 * Establish a connection to RabbitMQ, declare the exchange and queue,
 * bind them together, and start consuming messages.
 *
 * If the connection is lost an `error` / `close` event triggers automatic
 * reconnection via {@link scheduleReconnect}.
 */
export declare function startConsumer(): Promise<void>;
/**
 * Gracefully shut down the consumer by closing the channel and connection.
 *
 * Called during application shutdown (e.g. SIGINT / SIGTERM) to avoid
 * leaving orphaned connections on the broker.
 */
export declare function stopConsumer(): Promise<void>;
