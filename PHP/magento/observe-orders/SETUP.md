# Setup инструкције

## Предуслови

- Docker Desktop (покренут)
- Node.js 20+
- KnAllEdge backend покренут на порту 8001
- MongoDB покренут (за KnAllEdge)

## 1. Покретање Docker окружења (Magento + RabbitMQ)

```bash
cd /Users/mprinc/data/development/lab-zontik/PHP/magento/observe-orders
docker compose up -d
```

Сачекајте да сви контејнери буду healthy (~1-2 минута).

RabbitMQ Management UI: http://localhost:15672 (guest/guest)

## 2. Инсталација Magento-а

```bash
# Уђите у PHP-FPM контејнер
docker compose exec php-fpm bash

# Инсталирајте Magento (прилагодите credentials по потреби)
bin/magento setup:install \
  --base-url=http://localhost \
  --db-host=db \
  --db-name=magento \
  --db-user=magento \
  --db-password=magento \
  --admin-firstname=Admin \
  --admin-lastname=Admin \
  --admin-email=admin@example.com \
  --admin-user=admin \
  --admin-password=Admin123! \
  --language=en_US \
  --currency=USD \
  --timezone=Europe/Belgrade \
  --use-rewrites=1 \
  --search-engine=opensearch \
  --opensearch-host=opensearch \
  --opensearch-port=9200 \
  --amqp-host=rabbitmq \
  --amqp-port=5672 \
  --amqp-user=guest \
  --amqp-password=guest

# Инсталирајте php-amqplib зависност
composer require php-amqplib/php-amqplib:^3.0

# Омогућите наш модул
bin/magento module:enable KnAllEdge_OrderObserver
bin/magento setup:upgrade
bin/magento cache:flush
```

## 3. Копирање модула у Magento

Модул се мора налазити у Magento root директоријуму:

```bash
# Из Docker host-а — копирајте модул у Magento volume
docker compose cp magento/app/code/KnAllEdge php-fpm:/var/www/html/app/code/KnAllEdge
```

## 4. Покретање Node.js Worker-а

```bash
cd worker
npm install
npm run dev    # development са hot-reload
# или
npm run build && npm start  # production
```

## 5. Покретање React Frontend-а

```bash
cd frontend
npm install
npm run dev    # Vite dev server на http://localhost:5173
```

## Тестирање

1. Отворите Magento storefront: http://localhost
2. Региструјте се као корисник
3. Додајте производ у листу жеља или корпу
4. Завршите наруџбу
5. Проверите RabbitMQ UI: http://localhost:15672 → Queues → magento_order_events_queue
6. Worker би требало да логује обраду порука у конзоли
7. Отворите React frontend: http://localhost:5173 — требало би да видите корисника и производе
