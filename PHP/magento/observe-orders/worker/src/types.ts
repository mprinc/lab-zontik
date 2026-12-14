/**
 * @file types.ts
 * @description Типови специфични за Magento поруке примљене из RabbitMQ реда.
 *
 * За KnAllEdge типове (KNode, KEdge, ServerData) користимо
 * `@colabo-knalledge/i-core` библиотеку — овдје дефинишемо само
 * структуре Magento event порука које нису дио KnAllEdge екосистема.
 */

// ---------------------------------------------------------------------------
// Magento event типови — структуре примљене из RabbitMQ реда порука
// ---------------------------------------------------------------------------

/**
 * Подаци о кориснику приложени уз Magento event.
 * Null за guest checkout.
 */
export interface MagentoCustomer {
  /** Magento интерни ID корисника (null за госте) */
  id: number | null;
  /** Email адреса — користи се као јединствени кључ у KnAllEdge-у */
  email: string;
  /** Име корисника */
  firstname: string;
  /** Презиме корисника */
  lastname: string;
}

/**
 * Подаци о производу из Magento event поруке.
 */
export interface MagentoProduct {
  /** Magento интерни ID производа */
  id: number;
  /** SKU — јединствени идентификатор производа у каталогу */
  sku: string;
  /** Назив производа */
  name: string;
  /** Цијена у тренутку догађаја */
  price: number;
  /** Наручена количина */
  qty: number;
}

/**
 * Главна структура поруке из RabbitMQ реда.
 * Представља један Magento пословни догађај.
 */
export interface MagentoEvent {
  /** Тип догађаја: add_to_wishlist, add_to_cart, checkout_start, order_complete, shipment */
  event_type: string;
  /** ISO-8601 timestamp када се догађај десио у Magento-у */
  timestamp: string;
  /** Корисник повезан са догађајем (null за анонимне) */
  customer: MagentoCustomer | null;
  /** Листа производа укључених у догађај */
  products: MagentoProduct[];
  /** Magento order ID (null за догађаје прије наруџбе: wishlist, cart) */
  order_id: number | null;
  /** Укупан износ наруџбе (null за догађаје прије наруџбе) */
  order_total: number | null;
}
