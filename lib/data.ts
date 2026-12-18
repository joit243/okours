export type Course = { id: string; title: string; author: string; category: string; level: string; price: number; lessons: number; cover?: string | null };
export type Product = { id: string; title: string; type: string; price: number; stock: string; seller?: string; summary?: string; cover?: string | null };
export type Member = { id: string; name: string; role: string; city: string; skills: string[] };
export type Community = { id: string; name: string; description: string; members: number };

// Données d'exemple. Remplacées par Chariow et la base de données au fil du développement.
export const courses: Course[] = [];

export const products: Product[] = [];

export const members: Member[] = [];

export const communities: Community[] = [];

export const formatPrice = (n: number) => (n === 0 ? "Gratuit" : `${n.toLocaleString("fr-FR")} FCFA`);
