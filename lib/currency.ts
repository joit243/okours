/**
 * Devise affichée selon le pays de l'utilisateur. Les montants restent stockés
 * dans la devise de la boutique du créateur ; ici seulement l'affichage.
 * Les taux de change ne sont pas gérés : à ajouter avant tout paiement multi-devises.
 */
const currencyByCountry: Record<string, string> = {
  SN: "XOF", CI: "XOF", BJ: "XOF", BF: "XOF", ML: "XOF", TG: "XOF", NE: "XOF", GW: "XOF",
  CM: "XAF", GA: "XAF", CG: "XAF", TD: "XAF", CF: "XAF", GQ: "XAF",
  GN: "GNF", CD: "CDF", GH: "GHS", NG: "NGN", KE: "KES", FR: "EUR", BE: "EUR", CA: "CAD",
  US: "USD", GB: "GBP", MA: "MAD", DZ: "DZD", TN: "TND",
};

export function currencyFor(countryCode?: string): string {
  return (countryCode && currencyByCountry[countryCode.toUpperCase()]) || "USD";
}

export function formatMoney(amount: number, currency: string, locale = "fr-FR"): string {
  const zeroDecimals = ["XOF", "XAF", "GNF", "CDF", "NGN", "KES"].includes(currency);
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    maximumFractionDigits: zeroDecimals ? 0 : 2,
  }).format(amount);
}
