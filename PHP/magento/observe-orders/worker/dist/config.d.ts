/**
 * @file config.ts
 * @description Centralised configuration constants for the worker service.
 *
 * Values are read from environment variables when available, falling back to
 * sensible development defaults.  In production, configure these through the
 * deployment environment (e.g. Docker Compose env, Kubernetes ConfigMap).
 */
/** AMQP connection URL for RabbitMQ (protocol://user:pass@host:port) */
export declare const RABBITMQ_URL: string;
/** Base URL of the KnAllEdge REST API (no trailing slash) */
export declare const KNALLEDGE_API_URL: string;
/** Name of the RabbitMQ queue to consume Magento order events from */
export declare const QUEUE_NAME: string;
/** Name of the RabbitMQ exchange that Magento publishes order events to */
export declare const EXCHANGE_NAME: string;
/**
 * Delay in milliseconds before attempting to reconnect to RabbitMQ
 * after a connection failure.
 */
export declare const RECONNECT_DELAY_MS: number;
/**
 * Default "iAmId" value used when creating KnAllEdge nodes and edges.
 * This identifies the worker service as the creator of these entities.
 */
export declare const DEFAULT_IAM_ID: string;
