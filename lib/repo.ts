import { getSupabase } from "./supabase";
import { communities as sampleCommunities, courses as sampleCourses, products as sampleProducts, type Community, type Course, type Product } from "./data";

/**
 * Accès aux données. Avec Supabase configuré, on lit la base ; sinon, ou en cas d'erreur,
 * on renvoie les données d'exemple pour que l'app reste utilisable.
 */

export async function listCourses(): Promise<Course[]> {
  const supabase = getSupabase();
  if (!supabase) return sampleCourses;
  const { data, error } = await supabase
    .from("products")
    .select("id, title, price_minor, cover_url, lessons(id), profiles(full_name)")
    .eq("kind", "course")
    .eq("published", true)
    .order("created_at", { ascending: false });
  // Tant qu'aucun cours n'est publié, on montre les exemples pour que la page ne soit pas vide.
  if (error || !data || data.length === 0) return sampleCourses;
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    author: (row.profiles as unknown as { full_name: string } | null)?.full_name ?? "Formateur",
    category: "Cours",
    level: "Tous niveaux",
    price: row.price_minor,
    lessons: Array.isArray(row.lessons) ? row.lessons.length : 0,
    cover: row.cover_url,
  }));
}

export async function listProducts(): Promise<Product[]> {
  const supabase = getSupabase();
  if (!supabase) return sampleProducts;
  const { data, error } = await supabase
    .from("products")
    .select("id, title, kind, price_minor, description, cover_url, profiles(full_name)")
    .eq("published", true)
    .neq("kind", "course")
    .order("created_at", { ascending: false });
  // Tant qu'aucun produit n'est publié, on montre les exemples pour que la boutique ne soit pas vide.
  if (error || !data || data.length === 0) return sampleProducts;
  const kindLabel: Record<string, string> = { digital: "Fichier", ebook: "Ebook", template: "Template", licence: "Licence", bundle: "Bundle", service: "Coaching" };
  return data.map((row) => ({
    id: row.id,
    title: row.title,
    type: kindLabel[row.kind] ?? row.kind,
    price: row.price_minor,
    stock: "Illimité",
    seller: (row.profiles as unknown as { full_name: string } | null)?.full_name,
    summary: row.description ? (row.description.length > 110 ? `${row.description.slice(0, 107)}…` : row.description) : undefined,
    cover: row.cover_url,
  }));
}

export async function listCommunities(): Promise<Community[]> {
  const supabase = getSupabase();
  if (!supabase) return sampleCommunities;
  const { data, error } = await supabase
    .from("communities")
    .select("id, name, description")
    .order("created_at", { ascending: false });
  if (error || !data || data.length === 0) return sampleCommunities;
  return data.map((row) => ({ id: row.id, name: row.name, description: row.description ?? "", members: 0 }));
}
