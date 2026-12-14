/**
 * @file colabo-init.ts
 * @description Иницијализација Colabo екосистема за worker сервис.
 *
 * Мора се импортовати ПРИЈЕ креирања било којег сервиса из
 * @colabo-knalledge/i-core-services, јер сервиси у конструктору
 * читају конфигурацију из @colabo-utils/i-config.
 *
 * Прати исти образац као bukvik-executors/typescript/src/executors-provider.config.ts.
 */

import { init, IColaboConfig } from "@colabo-utils/i-config";
import { KNALLEDGE_SERVER_URL, DEFAULT_IAM_ID } from "./config";

/**
 * Colabo globalSet конфигурациони објекат.
 *
 * Формат прати bukvik-executors референтну имплементацију:
 *   - puzzles["@colabo-knalledge/i-core-services"].serverUrl — URL за KnAllEdge API
 *   - general.serverUrl — глобални fallback
 */
export const globalSet: IColaboConfig = {
  puzzles: {
    "@colabo-knalledge/i-core-services": {
      debug: true,
      iAmId: DEFAULT_IAM_ID,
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
