/**
 * @file vite.config.ts
 * @description Vite конфигурација за observe-orders React фронтенд.
 *
 * Поред React плагина, конфигурише resolve.alias за Colabo библиотеке
 * тако да Vite bundler зна гдје да их пронађе (исти путеви као у
 * tsconfig.colabo.json, али у формату који Vite разумије).
 *
 * tsconfig.colabo.json paths раде за TypeScript компајлер (тип-чекинг),
 * али Vite има засебну резолуцију модула која захтијева resolve.alias.
 */

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import path from "path";

/**
 * Коријенска путања до Colabo извоног кода.
 * Сви @colabo-* пакети се резолвирају одавде.
 */
const COLABO_ROOT =
  "/Users/mprinc/data/development/colabo-zontik/colabo/src/isomorphic";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      /* KnAllEdge core типови (IKNode, IKEdge, KNodeFrontend, итд.) */
      "@colabo-knalledge/i-core": path.resolve(
        COLABO_ROOT,
        "puzzles/knalledge/core"
      ),
      /* KnAllEdge HTTP сервиси (ColaboKnAllEdgeNodeService, KnalledgeEdgeService) */
      "@colabo-knalledge/i-core-services": path.resolve(
        COLABO_ROOT,
        "puzzles/knalledge/core-services"
      ),
      /* Headless (non-Angular) HttpClient и UtilsNotificationService */
      "@colabo-headless/i-core": path.resolve(
        COLABO_ROOT,
        "puzzles/headless/core-backend"
      ),
      /* Colabo конфигурациони систем */
      "@colabo-utils/i-config": path.resolve(
        COLABO_ROOT,
        "dev_puzzles/utils/config"
      ),
      /* Notification сервис (зависност i-core-services) */
      "@colabo-utils/i-notifications": path.resolve(
        COLABO_ROOT,
        "dev_puzzles/utils/notifications"
      ),
      /* Verify утилити (зависност i-core-services) */
      "@colabo-utils/i-verify": path.resolve(
        COLABO_ROOT,
        "dev_puzzles/utils/verify"
      ),
    },
  },
});
