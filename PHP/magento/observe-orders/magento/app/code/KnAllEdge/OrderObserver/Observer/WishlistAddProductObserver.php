<?php
/**
 * KnAllEdge_OrderObserver Wishlist Add Product Observer
 *
 * Listens to the "wishlist_add_product" frontend event, which Magento
 * dispatches after a customer successfully adds a product to their
 * wishlist.  The observer extracts the customer and product information
 * from the event data and publishes an "add_to_wishlist" message to
 * RabbitMQ via the EventPublisher service.
 *
 * @category  KnAllEdge
 * @package   KnAllEdge_OrderObserver
 */

namespace KnAllEdge\OrderObserver\Observer;

use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Magento\Customer\Model\Session as CustomerSession;
use Psr\Log\LoggerInterface;
use KnAllEdge\OrderObserver\Service\EventPublisher;

class WishlistAddProductObserver implements ObserverInterface
{
    /**
     * @var EventPublisher Service that publishes event payloads to RabbitMQ.
     */
    private EventPublisher $eventPublisher;

    /**
     * @var CustomerSession Magento customer session, used to retrieve the
     *                      currently logged-in customer's data.
     */
    private CustomerSession $customerSession;

    /**
     * @var LoggerInterface PSR-3 logger for recording errors.
     */
    private LoggerInterface $logger;

    /**
     * Constructor.
     *
     * All dependencies are injected by Magento's DI container.
     *
     * @param EventPublisher  $eventPublisher  Publishes events to RabbitMQ.
     * @param CustomerSession $customerSession Provides current customer data.
     * @param LoggerInterface $logger          Logger for error reporting.
     */
    public function __construct(
        EventPublisher $eventPublisher,
        CustomerSession $customerSession,
        LoggerInterface $logger
    ) {
        $this->eventPublisher  = $eventPublisher;
        $this->customerSession = $customerSession;
        $this->logger          = $logger;
    }

    /**
     * Handle the "wishlist_add_product" event.
     *
     * The event carries two data keys:
     *   - "product"  (\Magento\Catalog\Model\Product) The product being added.
     *   - "wishlist" (\Magento\Wishlist\Model\Wishlist) The wishlist instance.
     *
     * We extract customer info from the session (wishlist requires login)
     * and product details from the product model, then forward everything
     * to the EventPublisher.
     *
     * @param Observer $observer The dispatched event observer object.
     *
     * @return void
     */
    public function execute(Observer $observer): void
    {
        try {
            /** @var \Magento\Catalog\Model\Product|null $product */
            $product = $observer->getEvent()->getData('product');

            // If the product is missing from the event, we cannot build the payload.
            if ($product === null) {
                $this->logger->warning('[KnAllEdge_OrderObserver] WishlistAddProductObserver: No product in event data.');
                return;
            }

            // ---- Build customer data array ----
            // Wishlist actions require a logged-in customer, so session data
            // should always be available.  We still guard against null.
            $customer = $this->extractCustomerData();

            // ---- Build products array (single product for this event) ----
            $products = [
                [
                    'id'    => (int) $product->getId(),
                    'sku'   => (string) $product->getSku(),
                    'name'  => (string) $product->getName(),
                    'price' => (float) $product->getFinalPrice(),
                    'qty'   => 1.0, // Wishlist additions are always qty 1
                ],
            ];

            // ---- Publish the event ----
            // No order exists at this stage, so order_id and order_total are null.
            $this->eventPublisher->publish(
                'add_to_wishlist',
                $customer,
                $products,
                null,  // order_id
                null   // order_total
            );
        } catch (\Exception $e) {
            $this->logger->error(
                sprintf('[KnAllEdge_OrderObserver] WishlistAddProductObserver error: %s', $e->getMessage())
            );
        }
    }

    /**
     * Extract the current customer's data from the session.
     *
     * Returns an associative array with the canonical customer structure,
     * or null if no customer is logged in (should not happen for wishlist,
     * but handled defensively).
     *
     * @return array|null Customer data array or null.
     */
    private function extractCustomerData(): ?array
    {
        // Check whether a customer is logged in
        if (!$this->customerSession->isLoggedIn()) {
            return null;
        }

        $customer = $this->customerSession->getCustomer();

        return [
            'id'        => (int) $customer->getId(),
            'email'     => (string) $customer->getEmail(),
            'firstname' => (string) $customer->getFirstname(),
            'lastname'  => (string) $customer->getLastname(),
        ];
    }
}
