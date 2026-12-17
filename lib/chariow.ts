import { listProducts } from "./repo";
import type { Product } from "./data";

/**
 * Adaptateur d'intégration Chariow.
 * Tant que CHARIOW_API_KEY et CHARIOW_API_BASE_URL ne sont pas définies, on lit les produits
 * de la base (ou les données d'exemple). L'endpoint Chariow exact reste à confirmer.
 */
export async function getStoreProducts(): Promise<Product[]> {
  const key = process.env.CHARIOW_API_KEY;
  const base = process.env.CHARIOW_API_BASE_URL;
  if (!key || !base) return listProducts();

  const res = await fetch(`${base}/products`, {
    headers: { Authorization: `Bearer ${key}`, Accept: "application/json" },
    next: { revalidate: 60 },
  });
  if (!res.ok) throw new Error(`Chariow a répondu ${res.status}`);
  // TODO: mapper la réponse Chariow vers le type Product une fois le format confirmé.
  return listProducts();
}
