<?php
/**
 * KnAllEdge_OrderObserver Shipment Observer
 *
 * Listens to the "sales_order_shipment_save_after" global event, which
 * Magento dispatches after a shipment record has been saved against an
 * order.  This covers both full and partial shipments created from
 * the admin panel, API, or any automated process.
 *
 * The observer extracts the parent order's customer data and the
 * specific items included in the shipment, then publishes a
 * "shipment" message to RabbitMQ via the EventPublisher service.
 *
 * @category  KnAllEdge
 * @package   KnAllEdge_OrderObserver
 */

namespace KnAllEdge\OrderObserver\Observer;

use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Psr\Log\LoggerInterface;
use KnAllEdge\OrderObserver\Service\EventPublisher;

class ShipmentObserver implements ObserverInterface
{
    /**
     * @var EventPublisher Service that publishes event payloads to RabbitMQ.
     */
    private EventPublisher $eventPublisher;

    /**
     * @var LoggerInterface PSR-3 logger for recording errors.
     */
    private LoggerInterface $logger;

    /**
     * Constructor.
     *
     * @param EventPublisher  $eventPublisher Publishes events to RabbitMQ.
     * @param LoggerInterface $logger         Logger for error reporting.
     */
    public function __construct(
        EventPublisher $eventPublisher,
        LoggerInterface $logger
    ) {
        $this->eventPublisher = $eventPublisher;
        $this->logger         = $logger;
    }

    /**
     * Handle the "sales_order_shipment_save_after" event.
     *
     * The event carries:
     *   - "shipment" (\Magento\Sales\Model\Order\Shipment) The shipment
     *     record that was just saved.
     *
     * A shipment references its parent order (getOrder()) and contains
     * shipment items (getAllItems()), each of which links back to the
     * corresponding order item. We extract shipped product details and
     * the parent order's customer info and financial totals.
     *
     * @param Observer $observer The dispatched event observer object.
     *
     * @return void
     */
    public function execute(Observer $observer): void
    {
        try {
            /** @var \Magento\Sales\Model\Order\Shipment|null $shipment */
            $shipment = $observer->getEvent()->getData('shipment');

            // If the shipment is missing from the event, we cannot proceed.
            if ($shipment === null) {
                $this->logger->warning('[KnAllEdge_OrderObserver] ShipmentObserver: No shipment in event data.');
                return;
            }

            // Retrieve the parent order from the shipment
            /** @var \Magento\Sales\Model\Order $order */
            $order = $shipment->getOrder();

            // ---- Build customer data from the parent order ----
            $customer = $this->extractCustomerFromOrder($order);

            // ---- Build products array from shipped items ----
            $products = $this->extractProductsFromShipment($shipment);

            // ---- Publish the event ----
            $this->eventPublisher->publish(
                'shipment',
                $customer,
                $products,
                (int) $order->getEntityId(),       // order_id
                (float) $order->getGrandTotal()    // order_total
            );
        } catch (\Exception $e) {
            $this->logger->error(
                sprintf('[KnAllEdge_OrderObserver] ShipmentObserver error: %s', $e->getMessage())
            );
        }
    }

    /**
     * Extract customer information from the parent order.
     *
     * Handles both registered customers (with a customer_id) and guest
     * checkouts (customer_id is null, but email and names are on the order).
     *
     * @param \Magento\Sales\Model\Order $order The parent order.
     *
     * @return array|null Customer data array, or null if no data is available.
     */
    private function extractCustomerFromOrder($order): ?array
    {
        $customerId = $order->getCustomerId();

        return [
            'id'        => $customerId ? (int) $customerId : null,
            'email'     => (string) $order->getCustomerEmail(),
            'firstname' => (string) $order->getCustomerFirstname(),
            'lastname'  => (string) $order->getCustomerLastname(),
        ];
    }

    /**
     * Extract product data from the items included in this shipment.
     *
     * Each shipment item (Magento\Sales\Model\Order\Shipment\Item) carries
     * the quantity shipped and references the parent order item for
     * product details (SKU, name, price).
     *
     * @param \Magento\Sales\Model\Order\Shipment $shipment The shipment.
     *
     * @return array Numerically-indexed array of product data arrays.
     */
    private function extractProductsFromShipment($shipment): array
    {
        $products = [];

        /** @var \Magento\Sales\Model\Order\Shipment\Item $shipmentItem */
        foreach ($shipment->getAllItems() as $shipmentItem) {
            // Get the parent order item to access product details
            $orderItem = $shipmentItem->getOrderItem();

            // Skip child items of configurable/bundle products to avoid duplicates
            if ($orderItem->getParentItemId()) {
                continue;
            }

            $products[] = [
                'id'    => (int) $orderItem->getProductId(),
                'sku'   => (string) $shipmentItem->getSku(),
                'name'  => (string) $shipmentItem->getName(),
                'price' => (float) $orderItem->getPrice(),
                'qty'   => (float) $shipmentItem->getQty(),   // qty shipped (may be partial)
            ];
        }

        return $products;
    }
}
