/**
 * @file event-processor.ts
 * @description Пословна логика за трансформацију Magento догађаја у KnAllEdge
 *              ентитете графа знања (KNode чворови и KEdge везе).
 *
 * Користи `@colabo-knalledge/i-core` типове (IKNode, IKEdge) за рад
 * са ентитетима графа знања.
 *
 * За сваки MagentoEvent процесор:
 *   1. Проналази или креира user KNode (тип: rima.user)
 *   2. Проналази или креира product KNode за сваку ставку (тип: magento.product)
 *   3. Креира event KNode (тип: magento.event)
 *   4. Креира везе (KEdge) између event-а, корисника и производа
 *   5. За "order_complete" креира директну везу корисник→производ
 */

import { IKNode, IKEdge } from "@colabo-knalledge/i-core";
import { KnAllEdgeClient } from "./knalledge-client";
import { MagentoEvent, MagentoProduct } from "./types";

/** Синглтон KnAllEdge клијент инстанца */
const client = new KnAllEdgeClient();

/**
 * Главна функција за обраду једног Magento event-а.
 *
 * Оркестрира цијели pipeline: разрешавање корисника, производа,
 * креирање event чвора, и повезивање свих ентитета у граф.
 *
 * @param event - Парсирани MagentoEvent payload из RabbitMQ поруке.
 * @throws Пропагира KnAllEdge API грешке тако да се порука може nack-овати.
 */
export async function processEvent(event: MagentoEvent): Promise<void> {
  console.log(
    `[Processor] Обрада догађаја "${event.event_type}" (order: ${event.order_id ?? "N/A"})`
  );

  // ------------------------------------------------------------------
  // Корак 1 — Разрешавање корисника
  // ------------------------------------------------------------------
  if (!event.customer) {
    console.warn("[Processor] Нема података о кориснику — прескачем.");
    return;
  }

  const userNode: IKNode = await client.getOrCreateUser(event.customer);
  console.log(`[Processor] User KNode: ${userNode._id}`);

  // ------------------------------------------------------------------
  // Корак 2 — Разрешавање производа
  // ------------------------------------------------------------------
  const productNodes: IKNode[] = await resolveProducts(event.products);

  // ------------------------------------------------------------------
  // Корак 3 — Креирање event чвора
  // ------------------------------------------------------------------
  const eventNode: IKNode = await createEventNode(event);
  console.log(`[Processor] Event KNode: ${eventNode._id}`);

  // ------------------------------------------------------------------
  // Корак 4 — Веза event → корисник (actor)
  // ------------------------------------------------------------------
  await createEventActorEdge(eventNode, userNode);

  // ------------------------------------------------------------------
  // Корак 5 — Веза event → производ (за сваки производ)
  // ------------------------------------------------------------------
  for (const productNode of productNodes) {
    await createEventProductEdge(eventNode, productNode);
  }

  // ------------------------------------------------------------------
  // Корак 6 — За завршене наруџбе: директна веза корисник → производ
  // ------------------------------------------------------------------
  if (event.event_type === "order_complete") {
    for (let i = 0; i < productNodes.length; i++) {
      await createUserPurchasedEdge(userNode, productNodes[i], event.products[i]);
    }
  }

  console.log(
    `[Processor] Успјешно обрађен "${event.event_type}" (order: ${event.order_id ?? "N/A"})`
  );
}

// ---------------------------------------------------------------------------
// Интерни помоћници
// ---------------------------------------------------------------------------

/**
 * Разрешава низ Magento производа у одговарајуће KNode-ове,
 * креирајући оне који не постоје.
 */
async function resolveProducts(products: MagentoProduct[]): Promise<IKNode[]> {
  const nodes: IKNode[] = [];

  for (const product of products) {
    const node = await client.getOrCreateProduct(product);
    console.log(`[Processor] Product KNode за SKU "${product.sku}": ${node._id}`);
    nodes.push(node);
  }

  return nodes;
}

/**
 * Креира KNode који представља сам Magento event.
 * Тип: "magento.event", dataContent садржи метаподатке.
 */
async function createEventNode(event: MagentoEvent): Promise<IKNode> {
  return client.createNode({
    name: event.event_type,
    type: "magento.event",
    dataContent: {
      eventType: event.event_type,
      timestamp: event.timestamp,
      orderId: event.order_id,
      orderTotal: event.order_total,
    },
  });
}

/**
 * Креира усмјерену везу event → корисник (тип: magento.event.actor).
 * Одговара на питање: "Ко је покренуо овај догађај?"
 */
async function createEventActorEdge(
  eventNode: IKNode,
  userNode: IKNode
): Promise<void> {
  await client.createEdge({
    name: "actor",
    type: "magento.event.actor",
    sourceId: eventNode._id,
    targetId: userNode._id,
    dataContent: {},
  });

  console.log(
    `[Processor] Edge actor: event ${eventNode._id} → user ${userNode._id}`
  );
}

/**
 * Креира усмјерену везу event → производ (тип: magento.event.product).
 * Одговара на питање: "Који производи су укључени у овај догађај?"
 */
async function createEventProductEdge(
  eventNode: IKNode,
  productNode: IKNode
): Promise<void> {
  await client.createEdge({
    name: "product",
    type: "magento.event.product",
    sourceId: eventNode._id,
    targetId: productNode._id,
    dataContent: {},
  });

  console.log(
    `[Processor] Edge product: event ${eventNode._id} → product ${productNode._id}`
  );
}

/**
 * Креира везу корисник → производ (тип: magento.user.purchased).
 * Само за "order_complete" догађаје.
 * Свака куповина добија своју везу за аудитабилност.
 */
async function createUserPurchasedEdge(
  userNode: IKNode,
  productNode: IKNode,
  product: MagentoProduct
): Promise<void> {
  await client.createEdge({
    name: "purchased",
    type: "magento.user.purchased",
    sourceId: userNode._id,
    targetId: productNode._id,
    dataContent: {
      qty: product.qty,
      price: product.price,
      sku: product.sku,
    },
  });

  console.log(
    `[Processor] Edge purchased: user ${userNode._id} → product ${productNode._id}`
  );
}
