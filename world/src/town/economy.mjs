import catalog from './catalog.json' with { type: 'json' };

export const welcomeGrant = 5000;
export const transferLimit = 10000;

// Residents can set their own prices. A town buyback must never pay more
// than buying the cheapest ingredient and crafting it for free.
export function buyback(item) {
  let price = Math.max(1, Math.floor(catalog.products[item] * 0.7));
  for (let raw = catalog.recipes[item]; raw; raw = catalog.recipes[raw]) {
    price = Math.min(price, catalog.products[raw]);
  }
  return price;
}
