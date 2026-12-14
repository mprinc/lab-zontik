/**
 * @file App.tsx
 * @description Root application component. Renders the top-level page layout
 * including the site header and the main UserProductList content area.
 */

import UserProductList from "./components/UserProductList";

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

/**
 * App is the root React component mounted by main.tsx.
 *
 * It provides:
 *   - A page header with the application title and description.
 *   - The UserProductList component which handles data loading and display.
 */
export default function App() {
  return (
    <div className="app">
      {/* ---- Site Header ---- */}
      <header className="app__header">
        <h1 className="app__title">Observe Orders</h1>
        <p className="app__subtitle">
          Users and their purchased products from KnAllEdge
        </p>
      </header>

      {/* ---- Main Content ---- */}
      <main className="app__main">
        <UserProductList />
      </main>
    </div>
  );
}
