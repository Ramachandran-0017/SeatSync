import type { Show } from "./api";

// Match FastAPI checkout_total. Amounts in paise, rates in basis points.
export function fare(event: Show, count: number) {
  const subtotal = event.price * count;
  const rate =
    event.category === "Movies" ? (event.price <= 10000 ? 250 : 900) : 0;
  const component = Math.floor((subtotal * rate + 5000) / 10000);
  return {
    subtotal,
    component,
    percent: rate / 100,
    total: subtotal + 2 * component,
  };
}
