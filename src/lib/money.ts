/** "12 500,50 €" → 1250050 centimes. null si invalide, négatif ou > 99 999 999,99 €. */
export function parseAmountCents(input: string): number | null {
  const cleaned = input.replace(/[€\s  ]/g, "").replace(",", ".");
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;
  const cents = Math.round(parseFloat(cleaned) * 100);
  return cents <= 9_999_999_999 ? cents : null;
}
