/**
 * @file index.ts
 * @description Entry point for the Magento order-events worker service.
 *
 * Bootstraps the RabbitMQ consumer and installs OS signal handlers for
 * graceful shutdown (SIGINT from Ctrl-C, SIGTERM from Docker / Kubernetes).
 *
 * Exit codes:
 *   0 — Clean shutdown triggered by a signal
 *   1 — Unexpected fatal error during startup
 */
export {};
