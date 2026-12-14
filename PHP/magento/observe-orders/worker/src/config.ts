/**
 * @file config.ts
 * @description Централизована конфигурација за worker сервис.
 *
 * Вриједности се читају из environment варијабли, са fallback на
 * развојне подразумеване вриједности.
 *
 * KnAllEdge API конфигурација (serverUrl, аутентификација) се управља
 * кроз @colabo-utils/i-config — види colabo-init.ts.
 */

/** AMQP конекциони URL за RabbitMQ */
export const RABBITMQ_URL: string =
  process.env.RABBITMQ_URL || "amqp://guest:guest@localhost:5672";

/**
 * Base URL KnAllEdge REST API-ја.
 * NestJS colabo-space апликација слуша на порту 8001.
 * Користи се за иницијализацију @colabo-utils/i-config.
 */
export const KNALLEDGE_SERVER_URL: string =
  process.env.KNALLEDGE_SERVER_URL || "http://127.0.0.1:8001";

/** Назив RabbitMQ реда из кога се конзумирају Magento event поруке */
export const QUEUE_NAME: string =
  process.env.QUEUE_NAME || "magento_order_events_queue";

/** Назив RabbitMQ exchange-а у који Magento публикује event поруке */
export const EXCHANGE_NAME: string =
  process.env.EXCHANGE_NAME || "magento_order_events";

/** Кашњење (ms) прије покушаја реконекције на RabbitMQ */
export const RECONNECT_DELAY_MS: number =
  Number(process.env.RECONNECT_DELAY_MS) || 5000;

/**
 * Подразумевани iAmId за КnAllEdge ентитете које worker креира.
 * Идентификује worker сервис као аутора.
 */
export const DEFAULT_IAM_ID: string =
  process.env.DEFAULT_IAM_ID || "magento-worker";
