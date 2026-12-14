# Технички детаљи: Observe Orders

## Стек технологија

| Слој               | Технологија          | Верзија   | Језик        |
|--------------------|----------------------|-----------|--------------|
| Е-трговина         | Magento 2            | 2.4.8+    | PHP 8.3      |
| Ред порука         | RabbitMQ             | 3.13      | Erlang       |
| Worker сервис      | Node.js              | 20+       | TypeScript   |
| База знања         | KnAllEdge/Colabo     | —         | TypeScript   |
| Складиште          | MongoDB              | —         | —            |
| Фронтенд           | React + Vite         | 18 / 5    | TypeScript   |
| Контејнери         | Docker Compose       | —         | YAML         |

## Екстерне библиотеке

### Magento модул (PHP)

#### php-amqplib/php-amqplib ^3.0

- **Шта ради:** PHP клијент за AMQP 0-9-1 протокол (RabbitMQ).
- **Зашто је изабран:** Директно публикује JSON поруке у RabbitMQ, даје потпуну
  контролу над форматом поруке (за разлику од Magento MessageQueue Framework-а
  који серијализује PHP објекте — тешке за парсирање из Node.js).
- **Документација:** https://github.com/php-amqplib/php-amqplib
- **Гдје се користи:** `magento/app/code/KnAllEdge/OrderObserver/Service/EventPublisher.php`

### Node.js Worker

#### amqplib ^0.10

- **Шта ради:** Node.js клијент за AMQP 0-9-1 протокол.
- **Зашто је изабран:** Де факто стандардна библиотека за RabbitMQ у Node.js
  екосистему. Подржава callback и Promise API, channel management, и аутоматски
  message acknowledgment.
- **Документација:** https://amqp-node.github.io/amqplib/
- **Гдје се користи:** `worker/src/consumer.ts`

#### @colabo-knalledge/i-core (Colabo екосистем)

- **Шта ради:** Изоморфна библиотека типова за KnAllEdge граф знања —
  IKNode, IKEdge, KNodeFrontend, KEdgeFrontend, ServerData, IApiRequest,
  KNODE_API_TYPE, KEDGE_API_TYPE.
- **Зашто је изабран:** Стандардни типови и оператори Colabo екосистема,
  гарантују компатибилност са KnAllEdge API-јем.
- **Интеграција:** Преко `tsconfig.colabo.json` paths мапирања (без npm link).
- **Гдје се користи:** `worker/src/knalledge-client.ts`, `worker/src/event-processor.ts`,
  `frontend/src/services/knalledge.ts`

#### @colabo-knalledge/i-core-services (Colabo екосистем)

- **Шта ради:** Изоморфни HTTP сервисни слој за KnAllEdge —
  ColaboKnAllEdgeNodeService (CRUD над KNode-овима),
  KnalledgeEdgeService (CRUD над KEdge-овима). Интерно користи axios
  преко @colabo-headless/i-core HttpClient-а.
- **Зашто је изабран:** Елиминише потребу за директним HTTP позивима ка
  KnAllEdge API-ју. Управља серијализацијом, URL конструкцијом, и
  сигурношћу (axios interceptor-и).
- **Интеграција:** Преко `tsconfig.colabo.json` paths мапирања. Конфигурише се
  преко @colabo-utils/i-config (serverUrl).
- **Гдје се користи:** `worker/src/knalledge-client.ts`, `frontend/src/services/knalledge.ts`

#### @colabo-headless/i-core (Colabo екосистем)

- **Шта ради:** Non-Angular (headless) имплементација HttpClient-а и
  UtilsNotificationService-а — замјена за Angular DI у Node.js и Vite окружењу.
- **Зашто је изабран:** @colabo-knalledge/i-core-services захтијева HttpClient
  и UtilsNotificationService као зависности конструктора.
- **Интеграција:** Преко `tsconfig.colabo.json` paths мапирања.
- **Гдје се користи:** `worker/src/knalledge-client.ts`, `frontend/src/services/knalledge.ts`

#### @colabo-utils/i-config (Colabo екосистем)

- **Шта ради:** Конфигурациони систем за Colabo модуле — init(), GetPuzzle(),
  GetString(). Чува глобални конфигурациони објекат.
- **Зашто је изабран:** @colabo-knalledge/i-core-services чита serverUrl из
  i-config у конструктору сервиса.
- **Интеграција:** Преко `tsconfig.colabo.json` paths мапирања.
- **Гдје се користи:** `worker/src/colabo-init.ts`, `frontend/src/colabo-init.ts`

#### typescript ^5.4

- **Шта ради:** Статички типизирани надскуп JavaScript-а.
- **Зашто је изабран:** Обезбјеђује type safety за све структуре података —
  од MagentoEvent поруке до KnAllEdge API одговора. Смањује runtime грешке.
- **Документација:** https://www.typescriptlang.org/docs/
- **Гдје се користи:** Цијели `worker/src/` директоријум

#### ts-node ^10

- **Шта ради:** TypeScript execution engine за Node.js — извршава .ts фајлове
  директно без претходне компилације.
- **Зашто је изабран:** Омогућава `npm run dev` за development без ручног
  `tsc` кoрака.
- **Документација:** https://typestrong.org/ts-node/
- **Гдје се користи:** `worker/package.json` dev script

#### nodemon ^3

- **Шта ради:** File watcher који рестартује Node.js процес при промјени фајлова.
- **Зашто је изабран:** Аутоматски рестарт worker-а при development-у.
- **Документација:** https://nodemon.io/
- **Гдје се користи:** `worker/package.json` dev script

### React Frontend

#### react ^18 / react-dom ^18

- **Шта ради:** Библиотека за изградњу кориснчких интерфејса.
- **Зашто је изабран:** Задато инструкцијама пројекта.
- **Документација:** https://react.dev/
- **Гдје се користи:** `frontend/src/components/*.tsx`, `frontend/src/App.tsx`

#### vite ^5

- **Шта ради:** Build tool и dev server за frontend апликације.
- **Зашто је изабран:** Брз dev server са HMR (Hot Module Replacement),
  једноставна конфигурација, нативна подршка за TypeScript.
- **Документација:** https://vite.dev/guide/
- **Гдје се користи:** `frontend/vite.config.ts`, `frontend/package.json`

#### @vitejs/plugin-react

- **Шта ради:** Vite plugin за React подршку (Fast Refresh, JSX transform).
- **Зашто је изабран:** Званичан plugin за React + Vite интеграцију.
- **Документација:** https://github.com/vitejs/vite-plugin-react
- **Гдје се користи:** `frontend/vite.config.ts`

### Docker сервиси

#### markoshust/magento-php:8.3-fpm-2

- **Шта ради:** PHP-FPM Docker image прилагођен за Magento 2 са свим потребним
  PHP екстензијама (intl, gd, sodium, xsl, soap, zip, итд.).
- **Зашто је изабран:** Дио markshust/docker-magento екосистема, најпопуларнијег
  Docker setup-а за Magento 2 (~2000 GitHub stars).
- **Документација:** https://github.com/markshust/docker-magento
- **Гдје се користи:** `docker-compose.yml` → php-fpm сервис

#### mariadb:11.4

- **Шта ради:** Релациона база података компатибилна са MySQL.
- **Зашто је изабран:** Магенто 2.4.8+ званично подржава MariaDB 11.4.
- **Документација:** https://mariadb.com/kb/en/mariadb-server-11-4/
- **Гдје се користи:** `docker-compose.yml` → db сервис

#### opensearchproject/opensearch:2.19

- **Шта ради:** Претраживач и аналитички engine (форк Elasticsearch-а).
- **Зашто је изабран:** Magento 2.4.6+ користи OpenSearch као подразумевани
  претраживач каталога (замјена за Elasticsearch).
- **Документација:** https://opensearch.org/docs/latest/
- **Гдје се користи:** `docker-compose.yml` → opensearch сервис

#### redis:7.2-alpine

- **Шта ради:** In-memory key-value store за кеширање.
- **Зашто је изабран:** Magento га користи за full-page cache и session storage.
  Alpine варијанта минимизира величину image-а.
- **Документација:** https://redis.io/docs/
- **Гдје се користи:** `docker-compose.yml` → redis сервис

#### rabbitmq:3.13-management-alpine

- **Шта ради:** Message broker са AMQP протоколом и web management UI-јем.
- **Зашто је изабран:** Централна компонента система — прима догађаје из
  Magento-а и доставља их Node.js worker-у. Management варијанта укључује
  web UI на порту 15672 за мониторинг.
- **Документација:** https://www.rabbitmq.com/docs
- **Гдје се користи:** `docker-compose.yml` → rabbitmq сервис

#### nginx:1.24-alpine

- **Шта ради:** Web сервер и реверзни прокси.
- **Зашто је изабран:** Стандардни web сервер за Magento 2 production и
  development deployment. Прослеђује PHP захтјеве на PHP-FPM, сервира
  статичке фајлове директно.
- **Документација:** https://nginx.org/en/docs/
- **Гдје се користи:** `docker-compose.yml` → nginx сервис, `docker/nginx/default.conf`

## Специфичне технологије и обрасци

### Magento 2 Event/Observer образац

Magento користи Observer design pattern за екстензибилност. Модул региструје
observer-е у XML фајловима (`etc/events.xml`, `etc/frontend/events.xml`), а
Magento их позива кад се одговарајући event деси.

- **Документација:** https://developer.adobe.com/commerce/php/development/components/events-and-observers/
- **Листа свих events:** https://developer.adobe.com/commerce/php/development/components/events-and-observers/event-list/

### AMQP 0-9-1 Topic Exchange

Користимо topic exchange тип у RabbitMQ гдје routing key има облик
`order.{event_type}`. Topic exchange подржава wildcard binding:
- `order.*` — прима све order догађаје
- `order.shipment` — прима само shipment догађаје
- `#` — прима све поруке (наш подразумевани binding)

- **Документација:** https://www.rabbitmq.com/tutorials/tutorial-five-javascript

### KnAllEdge Knowledge Graph

KnAllEdge је граф база знања из Colabo.Space екосистема. Чува знање као
типизиране чворове (KNode) и везе (KEdge) у MongoDB-у, експонирајући REST API.

- **API порт:** 8001
- **База:** MongoDB `KnAllEdge`
- **Колекције:** `knodes`, `kedges`
- **Документација:** Интерна — видјети `colabo-zontik/colabo/src/backend/dev_puzzles/knalledge/`
