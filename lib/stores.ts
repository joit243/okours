/** Boutiques des créateurs : types et moyens de paiement affichés sur la vitrine. */
export type Store = {
  id: string;
  owner_id: string;
  name: string;
  slug: string;
  description: string | null;
  tagline: string | null;
  logo_url: string | null;
  accent: string;
  payment_methods: string[];
  whatsapp: string | null;
  status: "ouverte" | "fermee";
  created_at: string;
};

export const STORE_FIELDS = "id, owner_id, name, slug, description, tagline, logo_url, accent, payment_methods, whatsapp, status, created_at";

export const PAYMENT_METHODS: { id: string; label: string; detail: string }[] = [
  { id: "mobile_money", label: "Mobile Money", detail: "M-Pesa, Orange Money, Airtel Money, MTN MoMo, Wave… selon le pays" },
  { id: "carte", label: "Carte bancaire", detail: "Visa et Mastercard" },
  { id: "devise_locale", label: "Votre devise", detail: "Prix convertis automatiquement" },
];

export const ACCENTS = ["#1f6bff", "#00b8d9", "#7c3aed", "#e11d74", "#f97316", "#16a34a", "#0f172a"];

export const initials = (s: string) => s.split(/\s+/).filter((w) => /^\p{L}/u.test(w)).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "OK";
