const amount = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });
const measure = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 1 });

export function formatPrice(cents: number, symbol: string) {
  return `${symbol} ${amount.format(cents / 100)}`;
}

export function formatCm(value: number) {
  return measure.format(value);
}
