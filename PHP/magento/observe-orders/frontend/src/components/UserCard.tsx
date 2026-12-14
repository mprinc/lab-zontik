/**
 * @file UserCard.tsx
 * @description Component that renders a single user "card" showing the user's
 * name, email, a list of products they have purchased (with prices), and an
 * expandable event timeline.
 */

import type { UserWithProducts } from "../types";
import EventTimeline from "./EventTimeline";

// ---------------------------------------------------------------------------
// Props interface
// ---------------------------------------------------------------------------

/**
 * Props accepted by the UserCard component.
 */
interface UserCardProps {
  /** Aggregated data for one user, including their products and events */
  data: UserWithProducts;
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * UserCard displays a card-style UI element for a single user.
 *
 * Layout:
 *   - Header: user's full name and email
 *   - Body: table of purchased products with SKU, name, and price
 *   - Footer: collapsible EventTimeline showing purchase events
 */
export default function UserCard({ data }: UserCardProps) {
  const { user, products, events } = data;

  /**
   * Compute the total spend for this user across all purchased products.
   * This is a simple sum of product prices (one entry per product).
   */
  const totalSpend = products.reduce((sum, product) => sum + product.price, 0);

  return (
    <article className="user-card">
      {/* ---- Card Header ---- */}
      <header className="user-card__header">
        <h2 className="user-card__name">
          {user.firstName} {user.lastName}
        </h2>
        <p className="user-card__email">{user.email}</p>
        {user.magentoId && (
          <span className="user-card__magento-id">
            Magento ID: {user.magentoId}
          </span>
        )}
      </header>

      {/* ---- Products Section ---- */}
      <section className="user-card__products">
        <h3 className="user-card__section-title">
          Purchased Products ({products.length})
        </h3>

        {products.length === 0 ? (
          <p className="user-card__no-products">No products purchased yet.</p>
        ) : (
          <>
            <table className="user-card__table">
              <thead>
                <tr>
                  <th>SKU</th>
                  <th>Product</th>
                  <th className="user-card__price-col">Price</th>
                </tr>
              </thead>
              <tbody>
                {products.map((product) => (
                  <tr key={product.id}>
                    <td className="user-card__sku">{product.sku}</td>
                    <td>{product.name}</td>
                    <td className="user-card__price-col">
                      ${product.price.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr>
                  <td colSpan={2} className="user-card__total-label">
                    Total
                  </td>
                  <td className="user-card__price-col user-card__total-value">
                    ${totalSpend.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </>
        )}
      </section>

      {/* ---- Events Section ---- */}
      <section className="user-card__events">
        <h3 className="user-card__section-title">
          Events ({events.length})
        </h3>
        <EventTimeline events={events} />
      </section>
    </article>
  );
}
