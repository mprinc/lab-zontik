"use strict";
/**
 * @file config.ts
 * @description Centralised configuration constants for the worker service.
 *
 * Values are read from environment variables when available, falling back to
 * sensible development defaults.  In production, configure these through the
 * deployment environment (e.g. Docker Compose env, Kubernetes ConfigMap).
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.DEFAULT_IAM_ID = exports.RECONNECT_DELAY_MS = exports.EXCHANGE_NAME = exports.QUEUE_NAME = exports.KNALLEDGE_API_URL = exports.RABBITMQ_URL = void 0;
/** AMQP connection URL for RabbitMQ (protocol://user:pass@host:port) */
exports.RABBITMQ_URL = process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";
/** Base URL of the KnAllEdge REST API (no trailing slash) */
exports.KNALLEDGE_API_URL = process.env.KNALLEDGE_API_URL || "http://localhost:8001";
/** Name of the RabbitMQ queue to consume Magento order events from */
exports.QUEUE_NAME = process.env.QUEUE_NAME || "magento_order_events_queue";
/** Name of the RabbitMQ exchange that Magento publishes order events to */
exports.EXCHANGE_NAME = process.env.EXCHANGE_NAME || "magento_order_events";
/**
 * Delay in milliseconds before attempting to reconnect to RabbitMQ
 * after a connection failure.
 */
exports.RECONNECT_DELAY_MS = Number(process.env.RECONNECT_DELAY_MS) || 5000;
/**
 * Default "iAmId" value used when creating KnAllEdge nodes and edges.
 * This identifies the worker service as the creator of these entities.
 */
exports.DEFAULT_IAM_ID = process.env.DEFAULT_IAM_ID || "magento-worker";
//# sourceMappingURL=config.js.map