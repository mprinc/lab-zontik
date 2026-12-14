/**
 * @file setup.ts
 * @description Global test setup — runs before all Vitest tests.
 *
 * Imports @testing-library/jest-dom which adds custom DOM matchers to Vitest:
 * - toBeInTheDocument()     → element exists in the DOM
 * - toHaveTextContent()     → element contains specific text
 * - toBeChecked()           → checkbox/radio is checked
 * - toBeDisabled()          → element has disabled attribute
 * - toHaveClass()           → element has specific CSS class
 *
 * These matchers make assertions more readable and produce better error messages.
 */

import '@testing-library/jest-dom';
