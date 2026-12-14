<?php
/**
 * KnAllEdge_OrderObserver Checkout Start Observer
 *
 * Listens to the "checkout_submit_before" frontend event, which Magento
 * dispatches just before the order placement is processed.  At this point
 * the quote (cart) is fully populated and the customer has confirmed
 * their intent to purchase.
 *
 * The observer extracts the customer information and ALL items currently
 * in the quote, then publishes a "checkout_start" message to RabbitMQ
 * via the EventPublisher service.
 *
 * @category  KnAllEdge
 * @package   KnAllEdge_OrderObserver
 */

namespace KnAllEdge\OrderObserver\Observer;

use Magento\Framework\Event\Observer;
use Magento\Framework\Event\ObserverInterface;
use Psr\Log\LoggerInterface;
use KnAllEdge\OrderObserver\Service\EventPublisher;

class CheckoutStartObserver implements ObserverInterface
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
     * Handle the "checkout_submit_before" event.
     *
     * The event carries:
     *   - "quote" (\Magento\Quote\Model\Quote) The quote (cart) being submitted.
     *
     * The quote contains customer details (including guest email if provided)
     * and all cart line items.  We iterate over visible items (to avoid child
     * items of configurable/bundle products appearing separately) and build
     * the products array.
     *
     * @param Observer $observer The dispatched event observer object.
     *
     * @return void
     */
    public function execute(Observer $observer): void
    {
        try {
            /** @var \Magento\Quote\Model\Quote|null $quote */
            $quote = $observer->getEvent()->getData('quote');

            // If the quote is missing, we cannot build the payload.
            if ($quote === null) {
                $this->logger->warning('[KnAllEdge_OrderObserver] CheckoutStartObserver: No quote in event data.');
                return;
            }

            // ---- Build customer data ----
            $customer = $this->extractCustomerFromQuote($quote);

            // ---- Build products array from all visible quote items ----
            $products = $this->extractProductsFromQuote($quote);

            // ---- Publish the event ----
            // The order has not been placed yet, so order_id is null.
            // We use the quote's grand total as a preview of the order total.
            $this->eventPublisher->publish(
                'checkout_start',
                $customer,
                $products,
                null,                                // order_id (not yet created)
                (float) $quote->getGrandTotal()      // order_total (from quote)
            );
        } catch (\Exception $e) {
            $this->logger->error(
                sprintf('[KnAllEdge_OrderObserver] CheckoutStartObserver error: %s', $e->getMessage())
            );
        }
    }

    /**
     * Extract customer information from the quote.
     *
     * Handles both registered customers and guests:
     *   - Registered customer: customer ID, email, first name, last name from
     *     the quote's customer object.
     *   - Guest: customer ID is null; email, first and last name are taken
     *     from the billing address (which is populated during guest checkout).
     *
     * @param \Magento\Quote\Model\Quote $quote The checkout quote.
     *
     * @return array|null Customer data array or null if completely unknown.
     */
    private function extractCustomerFromQuote($quote): ?array
    {
        $customerId = $quote->getCustomerId();

        if ($customerId) {
            // Registered customer – data is directly on the quote
            return [
                'id'        => (int) $customerId,
                'email'     => (string) $quote->getCustomerEmail(),
                'firstname' => (string) $quote->getCustomerFirstname(),
                'lastname'  => (string) $quote->getCustomerLastname(),
            ];
        }

        // Guest checkout – pull name from billing address if available
        $billingAddress = $quote->getBillingAddress();
        $email = $quote->getCustomerEmail()
            ?: ($billingAddress ? $billingAddress->getEmail() : null);

        // If we have no email at all, treat as truly anonymous
        if (empty($email)) {
            return null;
        }

        return [
            'id'        => null,
            'email'     => (string) $email,
            'firstname' => (string) ($billingAddress ? $billingAddress->getFirstname() : ''),
            'lastname'  => (string) ($billingAddress ? $billingAddress->getLastname() : ''),
        ];
    }

    /**
     * Extract product data from all visible items in the quote.
     *
     * "Visible" items are the parent items that the customer sees in the
     * cart.  Child items of configurable or bundle products are excluded
     * to avoid duplication.
     *
     * @param \Magento\Quote\Model\Quote $quote The checkout quote.
     *
     * @return array Numerically-indexed array of product data arrays.
     */
    private function extractProductsFromQuote($quote): array
    {
        $products = [];

        /** @var \Magento\Quote\Model\Quote\Item $item */
        foreach ($quote->getAllVisibleItems() as $item) {
            $products[] = [
                'id'    => (int) $item->getProductId(),
                'sku'   => (string) $item->getSku(),
                'name'  => (string) $item->getName(),
                'price' => (float) $item->getPrice(),
                'qty'   => (float) $item->getQty(),
            ];
        }

        return $products;
    }
}
