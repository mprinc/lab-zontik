/**
 * @file stores.ts
 * @description Lazy singleton фабрике за Colabo KnAllEdge сервисе.
 *
 * Прати исти образац као bukvik-executors/typescript/src/colabo/knalledge/stores.ts:
 *   - Сервиси се креирају лењо (при првом позиву)
 *   - HttpClient и UtilsNotificationService се прослеђују као null
 *     јер сервиси интерно користе axios директно
 *   - Користи ColaboKnAllEdgeNodeServiceExtended (проширена верзија)
 */

import { ColaboKnAllEdgeNodeServiceExtended, KnalledgeEdgeService } from "@colabo-knalledge/i-core-services";
import { HttpClient } from "@colabo-headless/i-core";
import { UtilsNotificationService } from "@colabo-headless/i-core/colabo-utils/f-notifications";

/** Референца на kNode сервис */
let _kNodeService: ColaboKnAllEdgeNodeServiceExtended;

/** Референца на kEdge сервис */
let _kEdgeService: KnalledgeEdgeService;

/** Фабрика за kNode сервис */
export const kNodeServiceGet = (): ColaboKnAllEdgeNodeServiceExtended => {
	if (!_kNodeService) _kNodeService = new ColaboKnAllEdgeNodeServiceExtended((null as unknown) as HttpClient, (null as unknown) as UtilsNotificationService);
	return _kNodeService;
}

/** Фабрика за kEdge сервис */
export const kEdgeServiceGet = (): KnalledgeEdgeService => {
	if (!_kEdgeService) _kEdgeService = new KnalledgeEdgeService((null as unknown) as HttpClient, (null as unknown) as UtilsNotificationService);
	return _kEdgeService;
}
