<?php
/**
 * KnAllEdge_OrderObserver Order Complete Observer
 *
 * Listens to the "sales_order_place_after" global event, which Magento
 * dispatches after an order has been successfully placed (in any area:
 * storefront, admin panel, API, etc.).
 *
 * The observer extracts the full order data -- customer information, all
 * ordered items, order ID, and grand total -- and publishes an
 * "order_complete" message to RabbitMQ via the EventPublisher service.
 *
 * @category  KnAllEdge
 * @package   KnAllEdge_OrderObserver
 */

namespace KnAllEdge\OrderObserver\Observer;

use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Psr\Log\LoggerInterface;
use KnAllEdge\OrderObserver\Service\EventPublisher;

class OrderCompleteObserver implements ObserverInterface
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
     * Handle the "sales_order_place_after" event.
     *
     * The event carries:
     *   - "order" (\Magento\Sales\Model\Order) The newly placed order.
     *
     * The order model contains customer data, all ordered items, the
     * entity ID (increment_id), and financial totals.  We normalise
     * everything into the canonical payload structure and publish it.
     *
     * @param Observer $observer The dispatched event observer object.
     *
     * @return void
     */
    public function execute(Observer $observer): void
    {
        try {
            /** @var \Magento\Sales\Model\Order|null $order */
            $order = $observer->getEvent()->getData('order');

            // If the order is missing from the event, we cannot build the payload.
            if ($order === null) {
                $this->logger->warning('[KnAllEdge_OrderObserver] OrderCompleteObserver: No order in event data.');
                return;
            }

            // ---- Build customer data ----
            $customer = $this->extractCustomerFromOrder($order);

            // ---- Build products array from order items ----
            $products = $this->extractProductsFromOrder($order);

            // ---- Publish the event ----
            $this->eventPublisher->publish(
                'order_complete',
                $customer,
                $products,
                (int) $order->getEntityId(),       // order_id
                (float) $order->getGrandTotal()    // order_total
            );
        } catch (\Exception $e) {
            $this->logger->error(
                sprintf('[KnAllEdge_OrderObserver] OrderCompleteObserver error: %s', $e->getMessage())
            );
        }
    }

    /**
     * Extract customer information from the order.
     *
     * Handles both registered customers and guests:
     *   - Registered customer: Has a non-null customer_id on the order.
     *   - Guest checkout: customer_id is null; email and names come from
     *     the order-level fields populated during guest checkout.
     *
     * @param \Magento\Sales\Model\Order $order The placed order.
     *
     * @return array|null Customer data array, or null if no data is available.
     */
    private function extractCustomerFromOrder($order): ?array
    {
        $customerId = $order->getCustomerId();

        // Build the customer array – works for both registered and guest
        return [
            'id'        => $customerId ? (int) $customerId : null,
            'email'     => (string) $order->getCustomerEmail(),
            'firstname' => (string) $order->getCustomerFirstname(),
            'lastname'  => (string) $order->getCustomerLastname(),
        ];
    }

    /**
     * Extract product data from all visible items in the order.
     *
     * We use getAllVisibleItems() to get the parent-level line items,
     * skipping child items of configurable and bundle products so that
     * quantities and prices are not double-counted.
     *
     * @param \Magento\Sales\Model\Order $order The placed order.
     *
     * @return array Numerically-indexed array of product data arrays.
     */
    private function extractProductsFromOrder($order): array
    {
        $products = [];

        /** @var \Magento\Sales\Model\Order\Item $item */
        foreach ($order->getAllVisibleItems() as $item) {
            $products[] = [
                'id'    => (int) $item->getProductId(),
                'sku'   => (string) $item->getSku(),
                'name'  => (string) $item->getName(),
                'price' => (float) $item->getPrice(),
                'qty'   => (float) $item->getQtyOrdered(),
            ];
        }

        return $products;
    }
}
