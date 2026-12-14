/**
 * @file types.ts
 * @description Генерички доменски интерфејси за observe-orders апликацију.
 *
 * Ови интерфејси су намјерно framework-agnostic (без React import-а)
 * тако да се могу користити у сервисима, тестовима, backend коду.
 *
 * За KnAllEdge типове (IKNode, IKEdge, ServerData) користимо
 * `@colabo-knalledge/i-core` библиотеку — овдје дефинишемо само
 * доменске типове специфичне за нашу апликацију.
 */

// ---------------------------------------------------------------------------
// Доменски ентитети
// ---------------------------------------------------------------------------

/**
 * Корисник у систему (мапиран из rima.user KnAllEdge чворова).
 */
export interface User {
  /** Јединствени ID у KnAllEdge-у */
  id: string;
  /** Име корисника */
  firstName: string;
  /** Презиме корисника */
  lastName: string;
  /** Email адреса */
  email: string;
  /** Опциони екстерни Magento customer ID */
  magentoId?: string;
}

/**
 * Производ (мапиран из magento.product KnAllEdge чворова).
 */
export interface Product {
  /** Јединствени ID у KnAllEdge-у */
  id: string;
  /** SKU — каталошки код производа */
  sku: string;
  /** Назив производа */
  name: string;
  /** Цијена у подразумеваној валути */
  price: number;
  /** Опциони екстерни Magento product ID */
  magentoId?: string;
}

/**
 * Догађај повезан са куповином (мапиран из magento.event KnAllEdge чворова).
 */
export interface PurchaseEvent {
  /** Јединствени ID у KnAllEdge-у */
  id: string;
  /** Врста догађаја (нпр. "order_complete", "shipment") */
  eventType: string;
  /** ISO-8601 timestamp догађаја */
  timestamp: string;
  /** Опциони Magento order ID */
  orderId?: string;
  /** Опциони укупан износ наруџбе */
  orderTotal?: number;
}

// ---------------------------------------------------------------------------
// Агрегирани view модели
// ---------------------------------------------------------------------------

/**
 * Корисник са свим производима које је купио и свим повезаним догађајима.
 * Примарна структура података за UI.
 */
export interface UserWithProducts {
  /** Корисник */
  user: User;
  /** Производи купљени (повезани преко magento.user.purchased веза) */
  products: Product[];
  /** Догађаји повезани са овим корисником */
  events: PurchaseEvent[];
}
