/**
 * @file consumer.ts
 * @description RabbitMQ consumer that listens on the Magento order-events queue,
 *              deserialises each message into a MagentoEvent, and delegates
 *              processing to the event-processor module.
 *
 * Includes automatic reconnection logic: if the connection drops, the consumer
 * waits for a configurable delay and then re-establishes the channel.
 */

import amqplib, { ChannelModel, Channel, ConsumeMessage } from "amqplib";
import {
  RABBITMQ_URL,
  QUEUE_NAME,
  EXCHANGE_NAME,
  RECONNECT_DELAY_MS,
} from "./config";
import { MagentoEvent } from "./types";
import { processEvent } from "./event-processor";

/** Active RabbitMQ connection model (set after a successful connect) */
let connection: ChannelModel | null = null;

/** Active RabbitMQ channel (set after a successful connect) */
let channel: Channel | null = null;

/**
 * Establish a connection to RabbitMQ, declare the exchange and queue,
 * bind them together, and start consuming messages.
 *
 * If the connection is lost an `error` / `close` event triggers automatic
 * reconnection via {@link scheduleReconnect}.
 */
export async function startConsumer(): Promise<void> {
  try {
    console.log(`[Consumer] Connecting to RabbitMQ at ${RABBITMQ_URL} ...`);
    connection = await amqplib.connect(RABBITMQ_URL);
    console.log("[Consumer] Connected to RabbitMQ");

    /* Listen for unexpected connection closure and schedule a reconnect */
    connection.on("error", (err: Error) => {
      console.error("[Consumer] RabbitMQ connection error:", err.message);
    });
    connection.on("close", () => {
      console.warn("[Consumer] RabbitMQ connection closed — will reconnect");
      scheduleReconnect();
    });

    /* Create a channel and declare the topology */
    channel = await connection.createChannel();
    console.log("[Consumer] Channel created");

    /*
     * Assert the fanout exchange that Magento publishes to.
     * `durable: true` ensures the exchange survives broker restarts.
     */
    await channel.assertExchange(EXCHANGE_NAME, "topic", { durable: true });
    console.log(`[Consumer] Exchange "${EXCHANGE_NAME}" asserted`);

    /*
     * Assert the queue this worker consumes from.
     * `durable: true` ensures queued messages survive broker restarts.
     */
    await channel.assertQueue(QUEUE_NAME, { durable: true });
    console.log(`[Consumer] Queue "${QUEUE_NAME}" asserted`);

    /* Bind the queue to the exchange — "#" је multi-word wildcard за topic exchange,
     * што значи да овај ред прима СВЕ поруке без обзира на routing key */
    await channel.bindQueue(QUEUE_NAME, EXCHANGE_NAME, "#");
    console.log(
      `[Consumer] Queue "${QUEUE_NAME}" bound to exchange "${EXCHANGE_NAME}"`
    );

    /*
     * Prefetch 1 means the broker delivers at most one un-acked message at
     * a time, providing basic back-pressure if processing is slow.
     */
    await channel.prefetch(1);

    /* Start consuming — each delivery is handled by onMessage */
    await channel.consume(QUEUE_NAME, onMessage, { noAck: false });
    console.log(`[Consumer] Waiting for messages on queue "${QUEUE_NAME}" ...`);
  } catch (err) {
    console.error(
      "[Consumer] Failed to start consumer:",
      (err as Error).message
    );
    scheduleReconnect();
  }
}

/**
 * Handle a single incoming message from the queue.
 *
 * The message body is expected to be a UTF-8 JSON string conforming to the
 * {@link MagentoEvent} interface.  On success the message is acknowledged
 * (acked); on failure it is negatively acknowledged (nacked) and requeued
 * so the broker can redeliver it later.
 *
 * @param msg - The raw AMQP message, or `null` if the consumer was cancelled.
 */
async function onMessage(msg: ConsumeMessage | null): Promise<void> {
  /* A null message means the consumer was cancelled by the broker */
  if (!msg) {
    console.warn("[Consumer] Consumer was cancelled by the broker");
    return;
  }

  const rawContent = msg.content.toString("utf-8");

  try {
    console.log("[Consumer] Received message:", rawContent.substring(0, 200));

    /* Parse the JSON payload into a typed MagentoEvent */
    const event: MagentoEvent = JSON.parse(rawContent);

    /* Validate that the essential fields are present */
    validateEvent(event);

    /* Delegate to the business-logic processor */
    await processEvent(event);

    /*
     * Acknowledge the message so it is removed from the queue.
     * This happens only AFTER successful processing to guarantee
     * at-least-once delivery semantics.
     */
    channel?.ack(msg);
    console.log("[Consumer] Message acknowledged");
  } catch (err) {
    console.error(
      "[Consumer] Error processing message:",
      (err as Error).message
    );

    /*
     * Nack the message and requeue it so the broker can redeliver.
     * The third argument (`true`) means "requeue this message".
     */
    channel?.nack(msg, false, true);
    console.warn("[Consumer] Message nacked and requeued");
  }
}

/**
 * Perform lightweight validation on a parsed MagentoEvent.
 *
 * Throws an Error if any required top-level field is missing so that the
 * message can be nacked early rather than failing deep inside the processor.
 *
 * @param event - The parsed event object to validate.
 * @throws Error if a required field is missing.
 */
function validateEvent(event: MagentoEvent): void {
  if (!event.event_type) {
    throw new Error("Missing required field: event_type");
  }
  /* order_id може бити null за wishlist/cart догађаје — не валидирамо */
  if (!Array.isArray(event.products)) {
    throw new Error("Missing or invalid field: products (expected array)");
  }
}

/**
 * Schedule a reconnection attempt after a delay.
 *
 * Cleans up any lingering connection references before waiting, then calls
 * {@link startConsumer} again.
 */
function scheduleReconnect(): void {
  /* Clear stale references so we don't try to use a dead channel */
  connection = null;
  channel = null;

  console.log(
    `[Consumer] Reconnecting in ${RECONNECT_DELAY_MS / 1000} seconds ...`
  );

  setTimeout(() => {
    startConsumer();
  }, RECONNECT_DELAY_MS);
}

/**
 * Gracefully shut down the consumer by closing the channel and connection.
 *
 * Called during application shutdown (e.g. SIGINT / SIGTERM) to avoid
 * leaving orphaned connections on the broker.
 */
export async function stopConsumer(): Promise<void> {
  console.log("[Consumer] Shutting down ...");

  try {
    if (channel) {
      await channel.close();
      console.log("[Consumer] Channel closed");
    }
  } catch (err) {
    console.error("[Consumer] Error closing channel:", (err as Error).message);
  }

  try {
    if (connection) {
      await connection.close();
      console.log("[Consumer] Connection closed");
    }
  } catch (err) {
    console.error(
      "[Consumer] Error closing connection:",
      (err as Error).message
    );
  }

  channel = null;
  connection = null;
  console.log("[Consumer] Shutdown complete");
}
