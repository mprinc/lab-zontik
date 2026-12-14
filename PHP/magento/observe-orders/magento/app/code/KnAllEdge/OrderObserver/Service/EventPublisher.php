<?php
/**
 * KnAllEdge_OrderObserver Event Publisher Service
 *
 * Responsible for connecting to RabbitMQ and publishing order-lifecycle
 * event messages.  Each message is a JSON payload containing customer data,
 * product data, and order metadata.  Messages are routed through a topic
 * exchange so that downstream consumers can bind with flexible routing-key
 * patterns (e.g. "order.*" or "order.shipment").
 *
 * RabbitMQ connection parameters are read from Magento's deployment
 * configuration (env.php) under the "queue/amqp" key so that no
 * credentials are hard-coded.
 *
 * @category  KnAllEdge
 * @package   KnAllEdge_OrderObserver
 */

namespace KnAllEdge\OrderObserver\Service;

use Magento\Framework\App\DeploymentConfig;
use PhpAmqpLib\Connection\AMQPStreamConnection;
use PhpAmqpLib\Message\AMQPMessage;
use Psr\Log\LoggerInterface;

class EventPublisher
{
    /**
     * Name of the RabbitMQ exchange where all order-lifecycle events are published.
     * The exchange type is "topic", allowing consumers to subscribe with wildcard
     * routing-key patterns.
     */
    private const EXCHANGE_NAME = 'magento_order_events';

    /**
     * Name of the default queue that is automatically bound to the exchange.
     * This queue catches all messages (routing key "#") so that a basic
     * consumer can start receiving events immediately without extra setup.
     */
    private const QUEUE_NAME = 'magento_order_events_queue';

    /**
     * @var DeploymentConfig Magento deployment configuration reader.
     *                       Used to retrieve AMQP connection settings from env.php.
     */
    private DeploymentConfig $deploymentConfig;

    /**
     * @var LoggerInterface PSR-3 logger for recording errors and debug info.
     */
    private LoggerInterface $logger;

    /**
     * @var AMQPStreamConnection|null Cached AMQP connection instance.
     *                                 Created lazily on first publish() call.
     */
    private ?AMQPStreamConnection $connection = null;

    /**
     * @var \PhpAmqpLib\Channel\AMQPChannel|null Cached AMQP channel instance.
     *                                            Created together with the connection.
     */
    private $channel = null;

    /**
     * Constructor.
     *
     * Dependencies are injected by Magento's object manager (see di.xml).
     *
     * @param DeploymentConfig $deploymentConfig  Reads AMQP config from env.php.
     * @param LoggerInterface  $logger            Logger for error/debug output.
     */
    public function __construct(
        DeploymentConfig $deploymentConfig,
        LoggerInterface $logger
    ) {
        $this->deploymentConfig = $deploymentConfig;
        $this->logger = $logger;
    }

    /**
     * Publish an order-lifecycle event to RabbitMQ.
     *
     * The method builds a standardised JSON payload from the provided
     * parameters, opens (or reuses) an AMQP connection, and publishes
     * the message to the topic exchange with routing key "order.{eventType}".
     *
     * If anything goes wrong (connection failure, channel error, etc.) the
     * exception is caught and logged so that the storefront operation is
     * never interrupted by a messaging failure.
     *
     * @param string     $eventType  One of: add_to_wishlist, add_to_cart,
     *                               checkout_start, order_complete, shipment.
     * @param array|null $customer   Associative array with keys: id, email,
     *                               firstname, lastname.  Null for guests.
     * @param array      $products   Numerically-indexed array of product arrays,
     *                               each with keys: id, sku, name, price, qty.
     * @param int|null   $orderId    The order entity ID (null before order placement).
     * @param float|null $orderTotal The order grand total (null before order placement).
     *
     * @return void
     */
    public function publish(
        string $eventType,
        ?array $customer,
        array $products,
        ?int $orderId = null,
        ?float $orderTotal = null
    ): void {
        try {
            // Build the standardised message payload
            $payload = $this->buildPayload($eventType, $customer, $products, $orderId, $orderTotal);

            // JSON-encode the payload for transmission
            $jsonBody = json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

            // Ensure we have an open AMQP connection and channel
            $this->ensureConnection();

            // Build the AMQP message with persistent delivery mode so that
            // messages survive broker restarts when the queue is durable.
            $message = new AMQPMessage($jsonBody, [
                'content_type'  => 'application/json',
                'delivery_mode' => AMQPMessage::DELIVERY_MODE_PERSISTENT,
            ]);

            // Routing key follows the pattern "order.{event_type}" which lets
            // consumers bind with patterns like "order.*" or "order.shipment".
            $routingKey = 'order.' . $eventType;

            // Publish to the topic exchange
            $this->channel->basic_publish($message, self::EXCHANGE_NAME, $routingKey);

            $this->logger->info(
                sprintf('[KnAllEdge_OrderObserver] Published event "%s" with routing key "%s".', $eventType, $routingKey)
            );
        } catch (\Exception $e) {
            // Log the error but never let a messaging failure break the
            // customer-facing storefront operation.
            $this->logger->error(
                sprintf(
                    '[KnAllEdge_OrderObserver] Failed to publish event "%s": %s',
                    $eventType,
                    $e->getMessage()
                )
            );
        }
    }

    /**
     * Build the standardised event payload array.
     *
     * The resulting array matches the canonical JSON structure expected by
     * all downstream consumers:
     *
     * {
     *   "event_type":  string,
     *   "timestamp":   string (ISO 8601),
     *   "customer":    { "id": int, "email": string, "firstname": string, "lastname": string } | null,
     *   "products":    [ { "id": int, "sku": string, "name": string, "price": float, "qty": float } ],
     *   "order_id":    int | null,
     *   "order_total": float | null
     * }
     *
     * @param string     $eventType  The event type identifier.
     * @param array|null $customer   Customer data or null for guests.
     * @param array      $products   Array of product data arrays.
     * @param int|null   $orderId    Order entity ID or null.
     * @param float|null $orderTotal Order grand total or null.
     *
     * @return array The assembled payload ready for JSON encoding.
     */
    private function buildPayload(
        string $eventType,
        ?array $customer,
        array $products,
        ?int $orderId,
        ?float $orderTotal
    ): array {
        return [
            'event_type'  => $eventType,
            'timestamp'   => (new \DateTime())->format(\DateTime::ATOM), // ISO 8601
            'customer'    => $customer,
            'products'    => $products,
            'order_id'    => $orderId,
            'order_total' => $orderTotal,
        ];
    }

    /**
     * Lazily establish an AMQP connection and channel, then declare the
     * exchange and queue so they exist before the first message is published.
     *
     * Connection parameters are read from Magento's deployment config
     * (app/etc/env.php) under the "queue/amqp" section, which is the
     * same location Magento's built-in AMQP framework reads from:
     *
     *   'queue' => [
     *       'amqp' => [
     *           'host'     => 'rabbitmq',
     *           'port'     => 5672,
     *           'user'     => 'guest',
     *           'password' => 'guest',
     *           'virtualhost' => '/',
     *       ],
     *   ],
     *
     * @return void
     *
     * @throws \Exception If the connection cannot be established.
     */
    private function ensureConnection(): void
    {
        // Reuse existing connection if it is still open
        if ($this->connection !== null && $this->connection->isConnected()) {
            return;
        }

        // ---- Read AMQP connection settings from Magento's env.php ----
        $host      = $this->deploymentConfig->get('queue/amqp/host', 'localhost');
        $port      = (int) $this->deploymentConfig->get('queue/amqp/port', 5672);
        $user      = $this->deploymentConfig->get('queue/amqp/user', 'guest');
        $password  = $this->deploymentConfig->get('queue/amqp/password', 'guest');
        $vhost     = $this->deploymentConfig->get('queue/amqp/virtualhost', '/');

        // ---- Open the TCP/AMQP connection ----
        $this->connection = new AMQPStreamConnection($host, $port, $user, $password, $vhost);

        // ---- Open a channel on the connection ----
        $this->channel = $this->connection->channel();

        // ---- Declare the topic exchange ----
        // Parameters: exchange, type, passive, durable, auto_delete
        // Durable=true so the exchange survives broker restarts.
        $this->channel->exchange_declare(
            self::EXCHANGE_NAME,
            'topic',    // Exchange type: enables wildcard routing-key matching
            false,      // passive:      do not just check existence; create if missing
            true,       // durable:      survive broker restarts
            false       // auto_delete:  do not delete when last queue unbinds
        );

        // ---- Declare the default queue ----
        // Durable=true so queued messages survive broker restarts.
        $this->channel->queue_declare(
            self::QUEUE_NAME,
            false,  // passive
            true,   // durable
            false,  // exclusive
            false   // auto_delete
        );

        // ---- Bind the queue to the exchange ----
        // Routing key "#" is a multi-word wildcard in topic exchanges,
        // meaning this queue receives ALL messages regardless of their
        // specific routing key.
        $this->channel->queue_bind(self::QUEUE_NAME, self::EXCHANGE_NAME, '#');

        $this->logger->info('[KnAllEdge_OrderObserver] AMQP connection established and exchange/queue declared.');
    }

    /**
     * Destructor: gracefully close the AMQP channel and connection when
     * this object is garbage-collected.
     *
     * Errors during cleanup are silently caught because the PHP process
     * may already be shutting down at this point.
     */
    public function __destruct()
    {
        try {
            if ($this->channel !== null) {
                $this->channel->close();
            }
            if ($this->connection !== null && $this->connection->isConnected()) {
                $this->connection->close();
            }
        } catch (\Exception $e) {
            // Swallow cleanup errors – nothing meaningful to do at destruct time.
        }
    }
}
