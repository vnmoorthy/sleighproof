// North Pole Toy Shop — cart pricing logic.
// Promo codes elves hand out at the door.
export const CODES = {
  SANTA50: { type: 'percent', value: 50 },
  ELF20: { type: 'flat', value: 20 },
  COCOA10: { type: 'percent', value: 10 },
};

export const TOYS = {
  sleigh: { name: 'Mini Sleigh', price: 24.99 },
  reindeer: { name: 'Plush Reindeer', price: 18.5 },
  snowglobe: { name: 'Snow Globe', price: 12.75 },
  cocoa: { name: 'Cocoa Kit', price: 9.99 },
};

export function subtotal(items) {
  return items.reduce((sum, it) => sum + TOYS[it.id].price * it.qty, 0);
}

export function applyDiscount(amount, codes) {
  let total = amount;
  for (const code of codes) {
    const promo = CODES[code];
    if (promo.type === 'percent') total -= amount * (promo.value / 100);
    else total -= promo.value;
  }
  return total;
}

export function checkout(items, codes = []) {
  const sub = subtotal(items);
  const total = applyDiscount(sub, codes);
  return { subtotal: sub, total, charged: `$${total.toFixed(2)}` };
}
