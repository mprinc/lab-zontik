/**
 * @file colabo-init.ts
 * @description Иницијализација Colabo екосистема за фронтенд апликацију.
 *
 * Мора се импортовати ПРИЈЕ креирања било којег сервиса из
 * @colabo-knalledge/i-core-services, јер сервиси у конструктору
 * читају конфигурацију из @colabo-utils/i-config.
 *
 * Прати исти образац као bukvik-executors/typescript/src/executors-provider.config.ts.
 */

import { init, IColaboConfig } from "@colabo-utils/i-config";

/**
 * Base URL KnAllEdge API-ја.
 * У продукцији читати из env конфигурације.
 */
const KNALLEDGE_SERVER_URL = "http://127.0.0.1:8001";

/**
 * Colabo globalSet конфигурациони објекат.
 *
 * Формат прати bukvik-executors референтну имплементацију.
 */
export const globalSet: IColaboConfig = {
  puzzles: {
    "@colabo-knalledge/i-core-services": {
      debug: true,
      serverUrl: KNALLEDGE_SERVER_URL,
    },
  },
  general: {
    serverUrl: KNALLEDGE_SERVER_URL,
  },
  dbConfig: {},
  paths: {},
};

/* Иницијализујемо i-config — од овог тренутка сервиси могу читати serverUrl */
init(globalSet);

console.log(
  `[Colabo] Конфигурација иницијализована (serverUrl: ${KNALLEDGE_SERVER_URL})`
);
