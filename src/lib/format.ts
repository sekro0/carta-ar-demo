const amount = new Intl.NumberFormat("es-AR", { maximumFractionDigits: 2 });

export function formatPrice(cents: number, symbol: string) {
  return `${symbol} ${amount.format(cents / 100)}`;
}
