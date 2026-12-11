export function formatPrice(price: number | null | undefined): string {
  if (!price) return "по запросу";
  return new Intl.NumberFormat("ru-RU").format(price) + " ₽";
}
