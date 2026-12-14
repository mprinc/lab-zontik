# Архитектура система: Observe Orders

## Преглед

Систем прати животни циклус куповине у Magento 2 е-трговини и гради граф знања
који повезује кориснике, производе и догађаје. Архитектура прати event-driven
образац гдје се сваки корак обрађује асинхроно преко реда порука.

```
┌──────────────────────┐
│     Magento 2        │
│  (PHP е-трговина)    │
│                      │
│  ┌────────────────┐  │
│  │   Observer-и   │──┼──── JSON ────► ┌──────────────┐
│  │ (хватају event)│  │                │   RabbitMQ   │
│  └────────────────┘  │                │  (ред порука) │
└──────────────────────┘                └──────┬───────┘
                                               │
                                          consume
                                               │
                                        ┌──────▼───────┐
                                        │  Node.js     │
                                        │  Worker      │
                                        │ (обрада msg) │
                                        └──────┬───────┘
                                               │
                                          REST API
                                               │
                                        ┌──────▼───────┐
                                        │  KnAllEdge   │
                                        │ (база знања) │
                                        │  MongoDB     │
                                        └──────┬───────┘
                                               │
                                          REST API
                                               │
                                        ┌──────▼───────┐
                                        │    React     │
                                        │  Frontend    │
                                        └──────────────┘
```

## Компоненте

### 1. Magento 2 (PHP е-трговина)

**Локација:** `magento/app/code/KnAllEdge/OrderObserver/`

Magento 2 је е-трговинска платформа која генерише пословне догађаје. Наш
кастом модул `KnAllEdge_OrderObserver` региструје Observer-е на кључне Magento
догађаје и прослеђује их у RabbitMQ.

**Праћени догађаји:**

| Magento event                        | Наш event_type    | Опис                              |
|--------------------------------------|--------------------|-----------------------------------|
| `wishlist_add_product`               | `add_to_wishlist`  | Производ додат у листу жеља       |
| `checkout_cart_add_product_complete`  | `add_to_cart`      | Производ додат у корпу            |
| `checkout_submit_before`             | `checkout_start`   | Корисник започео checkout         |
| `sales_order_place_after`            | `order_complete`   | Наруџба успјешно завршена          |
| `sales_order_shipment_save_after`    | `shipment`         | Испорука сачувана                 |

**Кључне класе:**

- `Service/EventPublisher.php` — Повезује се на RabbitMQ преко php-amqplib,
  објављује JSON поруке у topic exchange `magento_order_events` са routing key
  обликом `order.{event_type}`.
- `Observer/*Observer.php` — 5 observer класа, свака извлачи податке о
  кориснику и производима из Magento event објекта и прослеђује их
  EventPublisher-у.

### 2. RabbitMQ (ред порука)

**Конфигурација:** `docker-compose.yml` → сервис `rabbitmq`

RabbitMQ служи као посредник између Magento-а и Node.js worker-а.
Разлог коришћења: декуплира продуцента (Magento) од конзумента (Worker),
омогућава асинхрону обраду, и гарантује испоруку порука чак и ако је worker
тренутно недоступан.

**Топологија:**

- **Exchange:** `magento_order_events` (тип: `topic`, durable)
- **Queue:** `magento_order_events_queue` (durable, bound на `#`)
- **Routing keys:** `order.add_to_wishlist`, `order.add_to_cart`,
  `order.checkout_start`, `order.order_complete`, `order.shipment`

**Формат поруке (JSON):**

```json
{
  "event_type": "order_complete",
  "timestamp": "2026-04-05T14:30:00+02:00",
  "customer": {
    "id": 42,
    "email": "user@example.com",
    "firstname": "Марко",
    "lastname": "Перић"
  },
  "products": [
    { "id": 101, "sku": "SKU-001", "name": "Лаптоп", "price": 999.99, "qty": 1 }
  ],
  "order_id": 1234,
  "order_total": 999.99
}
```

### 3. Node.js Worker (обрада догађаја)

**Локација:** `worker/`

TypeScript сервис који конзумира поруке из RabbitMQ реда и трансформише их
у ентитете графа знања (KNode-ови и KEdge-ови) преко Colabo сервисних библиотека.

Комуникација са KnAllEdge API-јем се обавља искључиво преко
`@colabo-knalledge/i-core-services` (ColaboKnAllEdgeNodeService, KnalledgeEdgeService)
— НЕМА директних HTTP позива. Сервиси интерно управљају HTTP комуникацијом,
серијализацијом и сигурношћу преко axios-а.

**Процес обраде једног догађаја:**

1. **Разрјешавање корисника** — Тражи постојећи `rima.user` KNode по email-у;
   ако не постоји, креира нови.
2. **Разрјешавање производа** — За сваки производ из поруке, тражи
   `magento.product` KNode по SKU; ако не постоји, креира нови.
3. **Креирање event чвора** — Креира `magento.event` KNode са метаподацима.
4. **Повезивање** — Креира KEdge-ове:
   - `magento.event.actor`: event → корисник
   - `magento.event.product`: event → производ
   - `magento.user.purchased`: корисник → производ (само за `order_complete`)

**Кључни фајлови:**

- `src/colabo-init.ts` — Иницијализација @colabo-utils/i-config са serverUrl
- `src/consumer.ts` — RabbitMQ конзумер са аутоматским реконектом
- `src/event-processor.ts` — Пословна логика трансформације
- `src/knalledge-client.ts` — Клијент за KnAllEdge (преко i-core-services)
- `src/types.ts` — TypeScript интерфејси за Magento event структуре
- `src/config.ts` — Централизована конфигурација (RabbitMQ URL, KnAllEdge server URL)

### 4. KnAllEdge (база знања)

**Екстерни сервис:** Colabo.Space backend на порту 8001

KnAllEdge је граф база знања која чува ентитете као KNode-ове (чворове) и
KEdge-ове (везе). Користи MongoDB за перзистенцију.

**Типови чворова (KNode):**

| Тип               | Опис                    | dataContent                                    |
|--------------------|--------------------------|-----------------------------------------------|
| `rima.user`        | Корисник/купац           | firstName, lastName, email, magentoId         |
| `magento.product`  | Производ                 | sku, name, price, magentoId                   |
| `magento.event`    | Догађај куповине         | eventType, timestamp, orderId, orderTotal     |

**Типови веза (KEdge):**

| Тип                       | Смјер              | Опис                              |
|----------------------------|---------------------|-----------------------------------|
| `magento.event.actor`      | event → корисник    | Ко је покренуо догађај            |
| `magento.event.product`    | event → производ    | Који производи су укључени        |
| `magento.user.purchased`   | корисник → производ | Корисник је купио производ        |

**Примјер графа:**

```
[Марко Перић]  ◄── actor ── [order_complete #1234] ── product ──► [Лаптоп SKU-001]
      │                                                              ▲
      └──────────────── purchased ───────────────────────────────────┘
```

### 5. React Frontend (UI)

**Локација:** `frontend/`

TypeScript React апликација која приказује листу корисника и њихових купљених
производа. Комуницира са KnAllEdge API-јем преко Colabo сервисних библиотека
(`@colabo-knalledge/i-core-services`), исто као и worker.

**Кључне одлуке:**

- **Colabo библиотеке** — Комуникација са KnAllEdge-ом искључиво преко
  `@colabo-knalledge/i-core-services` и `@colabo-knalledge/i-core` — НЕМА
  директних fetch/axios позива.
- **Генерички интерфејси** — Сви типови (User, Product, PurchaseEvent) су
  дефинисани без React зависности у `types.ts`, тако да се могу реупотребити
  у другим контекстима.
- **Генерички сервисни слој** — `services/knalledge.ts` нема React import-е.
- **State management** — Обичан `useState`/`useEffect`, без екстерних библиотека.

**Компоненте:**

- `UserProductList.tsx` — Главна компонента, дохвата и приказује листу корисника
- `UserCard.tsx` — Картица једног корисника са табелом производа
- `EventTimeline.tsx` — Хронолошки приказ догађаја за корисника

## Комуникација између компоненти

| Од           | До           | Протокол                    | Формат  |
|--------------|--------------|------------------------------|---------|
| Magento      | RabbitMQ     | AMQP 0-9-1                  | JSON    |
| RabbitMQ     | Node Worker  | AMQP 0-9-1                  | JSON    |
| Node Worker  | KnAllEdge   | HTTP REST (i-core-services)  | JSON    |
| React        | KnAllEdge   | HTTP REST (i-core-services)  | JSON    |

## Docker окружење

`docker-compose.yml` подиже цијело Magento развојно окружење:

| Сервис      | Image                           | Порт(ови)     | Улога                          |
|-------------|---------------------------------|----------------|-------------------------------|
| nginx       | nginx:1.24-alpine               | 80             | Web сервер / реверзни прокси   |
| php-fpm     | markoshust/magento-php:8.3-fpm-2| —              | PHP апликацијски сервер        |
| db          | mariadb:11.4                    | 3306           | Релациона база за Magento      |
| opensearch  | opensearchproject/opensearch:2.19| 9200          | Претраживач каталога           |
| redis       | redis:7.2-alpine                | 6379           | Кеш и сесије                   |
| rabbitmq    | rabbitmq:3.13-management-alpine | 5672, 15672    | Ред порука + management UI     |

KnAllEdge и MongoDB се покрећу екстерно (већ су покренути).
