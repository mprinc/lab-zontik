/**
 * @file knalledge-client.ts
 * @description Клијент за KnAllEdge базу знања.
 *
 * Користи lazy singleton фабрике из colabo/knalledge/stores.ts
 * за приступ KnAllEdge сервисима (исти образац као bukvik-executors).
 *
 * Користи `@colabo-knalledge/i-core` за типове и операторе:
 *   - IKNode, IKEdge, IApiRequest, KNODE_API_TYPE, итд.
 *
 * ВАЖНО: colabo-init.ts МОРА бити импортован прије овог модула
 * да би @colabo-utils/i-config био иницијализован са serverUrl.
 */

import {
  IKNode,
  IKEdge,
  IApiRequest,
  KNODE_API_TYPE,
} from "@colabo-knalledge/i-core";
import { kNodeServiceGet, kEdgeServiceGet } from "./colabo/knalledge/stores";
import { MagentoCustomer, MagentoProduct } from "./types";

/**
 * Клијент класа за све интеракције са KnAllEdge базом знања.
 *
 * Добија сервисе преко фабрика из stores.ts (lazy singleton).
 * Сервиси интерно користе axios за HTTP — ми их само позивамо.
 */
export class KnAllEdgeClient {

  // -----------------------------------------------------------------------
  // KNode операције
  // -----------------------------------------------------------------------

  /**
   * Креира нови KNode у графу знања.
   *
   * @param data - Парцијални подаци за KNode (name, type, dataContent, итд.)
   * @returns Креирани KNode.
   */
  async createNode(data: Partial<IKNode>): Promise<IKNode> {
    const kNode: IKNode = {
      name: "",
      type: "",
      isPublic: true,
      ...data,
    } as IKNode;

    return kNodeServiceGet().createSingle(kNode);
  }

  /**
   * Претражује KNode-ове помоћу Colabo API упита.
   *
   * @param request - IApiRequest са параметрима претраге.
   * @returns Низ KNode-ова који одговарају упиту.
   */
  async findNodes(request: IApiRequest): Promise<IKNode[]> {
    return kNodeServiceGet().getVosWithColaboApi(request);
  }

  /**
   * Налази појединачни KNode по типу и пољу унутар dataContent.
   *
   * @param type  - KNode тип за филтрирање (нпр. "rima.user")
   * @param field - Назив поља у dataContent (нпр. "email")
   * @param value - Очекивана вриједност тог поља
   * @returns Први пронађени KNode или null.
   */
  async findNodeByTypeAndField(
    type: string,
    field: string,
    value: unknown
  ): Promise<IKNode | null> {
    const request: IApiRequest = {
      type: KNODE_API_TYPE.INDEX_COLABO_API,
      paramsDetailed: {
        type: { path: "type", value: type },
        [`dataContent.${field}`]: { path: `dataContent.${field}`, value },
      },
    };

    const nodes = await this.findNodes(request);
    return nodes.length > 0 ? nodes[0] : null;
  }

  // -----------------------------------------------------------------------
  // KEdge операције
  // -----------------------------------------------------------------------

  /**
   * Креира нови KEdge (усмјерену везу) између два KNode-а.
   *
   * @param data - Парцијални подаци за KEdge (name, type, sourceId, targetId, итд.)
   * @returns Креирани KEdge.
   */
  async createEdge(data: Partial<IKEdge>): Promise<IKEdge> {
    const kEdge: IKEdge = {
      name: "",
      type: "",
      sourceId: "",
      targetId: "",
      isPublic: true,
      ...data,
    } as IKEdge;

    const created = await kEdgeServiceGet().createWithPromise(kEdge);
    return created[0];
  }

  /**
   * Претражује KEdge-ове помоћу Colabo API упита.
   *
   * @param request - IApiRequest са параметрима претраге.
   * @returns Низ KEdge-ова који одговарају упиту.
   */
  async findEdges(request: IApiRequest): Promise<IKEdge[]> {
    return kEdgeServiceGet().getVosWithColaboApi(request);
  }

  // -----------------------------------------------------------------------
  // Доменски помоћници — идемпотентни "get or create" обрасци
  // -----------------------------------------------------------------------

  /**
   * Проналази постојећег корисника по email-у или креира новог.
   * Користи KNode тип "rima.user".
   */
  async getOrCreateUser(customer: MagentoCustomer): Promise<IKNode> {
    const existing = await this.findNodeByTypeAndField(
      "rima.user",
      "email",
      customer.email
    );

    if (existing) {
      console.log(
        `[KnAllEdge] Пронађен постојећи корисник "${customer.email}" (_id: ${existing._id})`
      );
      return existing;
    }

    console.log(`[KnAllEdge] Креирам новог корисника "${customer.email}"`);

    return this.createNode({
      name: `${customer.firstname} ${customer.lastname}`,
      type: "rima.user",
      dataContent: {
        firstName: customer.firstname,
        lastName: customer.lastname,
        email: customer.email,
        magentoId: customer.id,
      },
    });
  }

  /**
   * Проналази постојећи производ по SKU или креира нови.
   * Користи KNode тип "magento.product".
   */
  async getOrCreateProduct(product: MagentoProduct): Promise<IKNode> {
    const existing = await this.findNodeByTypeAndField(
      "magento.product",
      "sku",
      product.sku
    );

    if (existing) {
      console.log(
        `[KnAllEdge] Пронађен постојећи производ SKU "${product.sku}" (_id: ${existing._id})`
      );
      return existing;
    }

    console.log(`[KnAllEdge] Креирам нови производ SKU "${product.sku}"`);

    return this.createNode({
      name: product.name,
      type: "magento.product",
      dataContent: {
        sku: product.sku,
        name: product.name,
        price: product.price,
        magentoId: product.id,
      },
    });
  }
}
