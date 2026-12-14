/**
 * @file knalledge.ts
 * @description Сервисни слој за комуникацију са KnAllEdge REST API-јем.
 *
 * Користи lazy singleton фабрике из colabo/knalledge/stores.ts
 * за приступ KnAllEdge сервисима (исти образац као bukvik-executors).
 *
 * Користи `@colabo-knalledge/i-core` за типове и frontend класе:
 *   - IKNode, IKEdge, KNodeFrontend, KEdgeFrontend, IApiRequest, итд.
 *
 * Модул је намјерно без React import-а тако да се може користити
 * у CLI алатима, тестовима или server-side коду.
 *
 * ВАЖНО: colabo-init.ts МОРА бити импортован прије овог модула.
 */

import {
  IKNode,
  IKEdge,
  IApiRequest,
  KNodeFrontend,
  KEdgeFrontend,
  KNODE_API_TYPE,
  KEDGE_API_TYPE,
} from "@colabo-knalledge/i-core";

import { kNodeServiceGet, kEdgeServiceGet } from "../colabo/knalledge/stores";

import type {
  User,
  Product,
  PurchaseEvent,
  UserWithProducts,
} from "../types";

// ---------------------------------------------------------------------------
// Помоћници за претрагу
// ---------------------------------------------------------------------------

/**
 * Претражује KNode-ове по типу (MongoDB type поље).
 *
 * @param type - KNode тип за филтрирање (нпр. "rima.user", "magento.product")
 * @returns Низ KNode-ова одговарајућег типа.
 */
async function findNodesByType(type: string): Promise<IKNode[]> {
  const request: IApiRequest = {
    type: KNODE_API_TYPE.INDEX_COLABO_API,
    paramsDetailed: {
      type: { path: "type", value: type },
    },
  };
  return kNodeServiceGet().getVosWithColaboApi(request);
}

/**
 * Претражује KEdge-ове по типу и одређеном пољу.
 *
 * @param type  - KEdge тип (нпр. "magento.user.purchased")
 * @param field - Назив поља за филтрирање (нпр. "sourceId")
 * @param value - Очекивана вриједност тог поља
 * @returns Низ KEdge-ова који одговарају упиту.
 */
async function findEdgesByTypeAndField(
  type: string,
  field: string,
  value: unknown
): Promise<IKEdge[]> {
  const request: IApiRequest = {
    type: KEDGE_API_TYPE.INDEX_COLABO_API,
    paramsDetailed: {
      type: { path: "type", value: type },
      [field]: { path: field, value },
    },
  };
  return kEdgeServiceGet().getVosWithColaboApi(request);
}

/**
 * Дохвата појединачни KNode по ID-ју.
 *
 * @param id - KNode _id
 * @returns Дохваћени KNode.
 */
async function getNodeById(id: string): Promise<IKNode> {
  return kNodeServiceGet().getById(id);
}

// ---------------------------------------------------------------------------
// Маппери (IKNode → доменски типови)
// ---------------------------------------------------------------------------

/**
 * Конвертује KnAllEdge чвор типа "rima.user" у доменски User објекат.
 * Користи KNodeFrontend.factory() за креирање фронтенд инстанце.
 */
function mapNodeToUser(node: IKNode): User {
  const kNode = KNodeFrontend.factory(node);
  const data = kNode.dataContent ?? {};
  return {
    id: kNode._id ?? "",
    firstName: (data.firstName as string) ?? kNode.name ?? "",
    lastName: (data.lastName as string) ?? "",
    email: (data.email as string) ?? "",
    magentoId: (data.magentoId as string) ?? undefined,
  };
}

/**
 * Конвертује KnAllEdge чвор типа "magento.product" у доменски Product објекат.
 */
function mapNodeToProduct(node: IKNode): Product {
  const kNode = KNodeFrontend.factory(node);
  const data = kNode.dataContent ?? {};
  return {
    id: kNode._id ?? "",
    sku: (data.sku as string) ?? "",
    name: (data.name as string) ?? kNode.name ?? "",
    price: Number(data.price) || 0,
    magentoId: (data.magentoId as string) ?? undefined,
  };
}

/**
 * Конвертује KnAllEdge чвор типа "magento.event" у доменски PurchaseEvent објекат.
 */
function mapNodeToEvent(node: IKNode): PurchaseEvent {
  const kNode = KNodeFrontend.factory(node);
  const data = kNode.dataContent ?? {};
  return {
    id: kNode._id ?? "",
    eventType: (data.eventType as string) ?? kNode.name ?? "unknown",
    timestamp: (data.timestamp as string) ?? "",
    orderId: (data.orderId as string) ?? undefined,
    orderTotal: data.orderTotal != null ? Number(data.orderTotal) : undefined,
  };
}

// ---------------------------------------------------------------------------
// Јавни API
// ---------------------------------------------------------------------------

/**
 * Дохвата све кориснике из KnAllEdge-а (чворови типа "rima.user").
 */
export async function fetchUsers(): Promise<User[]> {
  const nodes = await findNodesByType("rima.user");
  return nodes.map(mapNodeToUser);
}

/**
 * Дохвата све производе из KnAllEdge-а (чворови типа "magento.product").
 */
export async function fetchProducts(): Promise<Product[]> {
  const nodes = await findNodesByType("magento.product");
  return nodes.map(mapNodeToProduct);
}

/**
 * Дохвата производе купљене од стране одређеног корисника.
 *
 * Стратегија:
 *   1. Дохвата "magento.user.purchased" везе гдје sourceId = userId
 *   2. За сваку везу дохвата циљни product чвор по targetId
 *   3. Мапира у Product доменски тип
 */
export async function fetchUserProducts(userId: string): Promise<Product[]> {
  const edges = await findEdgesByTypeAndField(
    "magento.user.purchased",
    "sourceId",
    userId
  );

  if (edges.length === 0) {
    return [];
  }

  /* Дохватамо сваки product чвор паралелно */
  const productPromises = edges.map((edge) => {
    const kEdge = KEdgeFrontend.factory(edge);
    const targetId = typeof kEdge.targetId === "string" ? kEdge.targetId : "";
    return getNodeById(targetId);
  });
  const productNodes = await Promise.all(productPromises);

  return productNodes.map(mapNodeToProduct);
}

/**
 * Дохвата events повезане са одређеним корисником.
 *
 * У графу знања, events показују КА корисницима преко "magento.event.actor" веза
 * (смјер: event → user). Тражимо везе гдје targetId = userId,
 * па дохватамо source (event) чворове.
 */
export async function fetchUserEvents(
  userId: string
): Promise<PurchaseEvent[]> {
  const edges = await findEdgesByTypeAndField(
    "magento.event.actor",
    "targetId",
    userId
  );

  if (edges.length === 0) {
    return [];
  }

  /* Дохватамо source event чворове паралелно */
  const eventPromises = edges.map((edge) => {
    const kEdge = KEdgeFrontend.factory(edge);
    const sourceId = typeof kEdge.sourceId === "string" ? kEdge.sourceId : "";
    return getNodeById(sourceId);
  });
  const eventNodes = await Promise.all(eventPromises);

  return eventNodes
    .map(mapNodeToEvent)
    .sort(
      (a, b) =>
        new Date(a.timestamp).getTime() - new Date(b.timestamp).getTime()
    );
}

/**
 * Дохвата све кориснике заједно са њиховим производима и догађајима.
 * Главна агрегациона функција за UI.
 */
export async function fetchUsersWithProducts(): Promise<UserWithProducts[]> {
  const users = await fetchUsers();

  const aggregated: UserWithProducts[] = await Promise.all(
    users.map(async (user) => {
      const [products, events] = await Promise.all([
        fetchUserProducts(user.id),
        fetchUserEvents(user.id),
      ]);
      return { user, products, events };
    })
  );

  /* Сортирамо по презимену, па имену */
  aggregated.sort((a, b) => {
    const lastCmp = a.user.lastName.localeCompare(b.user.lastName);
    return lastCmp !== 0
      ? lastCmp
      : a.user.firstName.localeCompare(b.user.firstName);
  });

  return aggregated;
}
