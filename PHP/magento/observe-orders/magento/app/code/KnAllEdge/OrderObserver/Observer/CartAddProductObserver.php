<?php
/**
 * KnAllEdge_OrderObserver Cart Add Product Observer
 *
 * Listens to the "checkout_cart_add_product_complete" frontend event, which
 * Magento dispatches after a product has been successfully added to the
 * shopping cart.  The observer extracts customer (if logged in) and product
 * information and publishes an "add_to_cart" message to RabbitMQ via the
 * EventPublisher service.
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

class CartAddProductObserver implements ObserverInterface
{
    /**
     * @var EventPublisher Service that publishes event payloads to RabbitMQ.
     */
    private EventPublisher $eventPublisher;

    /**
     * @var CustomerSession Magento customer session, used to retrieve the
     *                      currently logged-in customer's data.  May be a
     *                      guest (not logged in).
     */
    private CustomerSession $customerSession;

    /**
     * @var LoggerInterface PSR-3 logger for recording errors.
     */
    private LoggerInterface $logger;

    /**
     * Constructor.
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
     * Handle the "checkout_cart_add_product_complete" event.
     *
     * The event carries the following data keys:
     *   - "product"  (\Magento\Catalog\Model\Product) The product that was added.
     *   - "request"  (\Magento\Framework\App\RequestInterface) The HTTP request
     *                containing "qty" and other add-to-cart parameters.
     *
     * Guest checkout is supported: if no customer is logged in, the customer
     * field in the published message will be null.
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
                $this->logger->warning('[KnAllEdge_OrderObserver] CartAddProductObserver: No product in event data.');
                return;
            }

            // ---- Determine the quantity added ----
            // The "request" object contains the qty parameter submitted by the
            // add-to-cart form.  Defaults to 1 if not specified.
            $request = $observer->getEvent()->getData('request');
            $qty = 1.0;
            if ($request !== null && $request->getParam('qty')) {
                $qty = (float) $request->getParam('qty');
            }

            // ---- Build customer data array (null for guests) ----
            $customer = $this->extractCustomerData();

            // ---- Build products array (single product for this event) ----
            $products = [
                [
                    'id'    => (int) $product->getId(),
                    'sku'   => (string) $product->getSku(),
                    'name'  => (string) $product->getName(),
                    'price' => (float) $product->getFinalPrice(),
                    'qty'   => $qty,
                ],
            ];

            // ---- Publish the event ----
            // No order exists at this stage, so order_id and order_total are null.
            $this->eventPublisher->publish(
                'add_to_cart',
                $customer,
                $products,
                null,  // order_id
                null   // order_total
            );
        } catch (\Exception $e) {
            $this->logger->error(
                sprintf('[KnAllEdge_OrderObserver] CartAddProductObserver error: %s', $e->getMessage())
            );
        }
    }

    /**
     * Extract the current customer's data from the session.
     *
     * Returns null when the visitor is a guest (not logged in), which is
     * a common scenario for add-to-cart actions.
     *
     * @return array|null Customer data array or null for guests.
     */
    private function extractCustomerData(): ?array
    {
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
