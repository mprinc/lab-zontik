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

/*
 * ВАЖНО: colabo-init мора бити импортован ПРИЈЕ свих модула који
 * користе @colabo-knalledge/i-core-services, јер иницијализује
 * @colabo-utils/i-config са serverUrl конфигурацијом.
 */
import "./colabo-init";

import { startConsumer, stopConsumer } from "./consumer";

/**
 * Bootstrap the worker: start the RabbitMQ consumer and register signal
 * handlers so the process shuts down cleanly when asked.
 */
async function main(): Promise<void> {
  console.log("==============================================");
  console.log(" Magento Order Events Worker — Starting up");
  console.log("==============================================");

  /* ------------------------------------------------------------------
   * Register shutdown handlers BEFORE starting the consumer so we can
   * catch signals even during the initial connection phase.
   * ----------------------------------------------------------------*/
  registerShutdownHandlers();

  try {
    /* Start listening for messages on the RabbitMQ queue */
    await startConsumer();
  } catch (err) {
    console.error("[Main] Fatal error during startup:", (err as Error).message);
    process.exit(1);
  }
}

/**
 * Install handlers for SIGINT and SIGTERM that cleanly tear down the
 * RabbitMQ consumer before the process exits.
 *
 * A second signal while shutdown is already in progress forces an
 * immediate exit to prevent the process from hanging indefinitely.
 */
function registerShutdownHandlers(): void {
  /** Flag to detect a second signal during an in-progress shutdown */
  let isShuttingDown = false;

  /**
   * Shared handler for both SIGINT and SIGTERM.
   *
   * @param signal - The signal name that triggered the shutdown.
   */
  const handleSignal = async (signal: string): Promise<void> => {
    if (isShuttingDown) {
      console.log(`[Main] Received ${signal} again — forcing exit`);
      process.exit(0);
    }

    isShuttingDown = true;
    console.log(`\n[Main] Received ${signal} — initiating graceful shutdown`);

    try {
      await stopConsumer();
      console.log("[Main] Graceful shutdown complete");
      process.exit(0);
    } catch (err) {
      console.error(
        "[Main] Error during shutdown:",
        (err as Error).message
      );
      process.exit(1);
    }
  };

  /* Ctrl-C in a terminal */
  process.on("SIGINT", () => handleSignal("SIGINT"));

  /* Docker stop / Kubernetes pod termination */
  process.on("SIGTERM", () => handleSignal("SIGTERM"));
}

/* Kick everything off */
main();
