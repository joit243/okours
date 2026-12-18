export type Course = { id: string; title: string; author: string; category: string; level: string; price: number; lessons: number; cover?: string | null };
export type Product = { id: string; title: string; type: string; price: number; stock: string; seller?: string; summary?: string; cover?: string | null };
export type Member = { id: string; name: string; role: string; city: string; skills: string[] };
export type Community = { id: string; name: string; description: string; members: number };

// Données d'exemple. Remplacées par Chariow et la base de données au fil du développement.
export const courses: Course[] = [
  { id: "c1", title: "Lancer une boutique en ligne en 30 jours", author: "Awa Diallo", category: "Business", level: "Débutant", price: 25000, lessons: 18 },
  { id: "c2", title: "Montage vidéo pour les réseaux sociaux", author: "Jooel", category: "Création", level: "Intermédiaire", price: 15000, lessons: 24 },
  { id: "c3", title: "Vendre avec Mobile Money", author: "Kofi Mensah", category: "Business", level: "Débutant", price: 0, lessons: 9 },
  { id: "c4", title: "IA générative pour créateurs", author: "Mariam Traoré", category: "Tech & IA", level: "Avancé", price: 35000, lessons: 12 },
  { id: "c5", title: "Publicité Facebook et Instagram rentable", author: "Ibrahim Sow", category: "Marketing", level: "Intermédiaire", price: 20000, lessons: 16 },
  { id: "c6", title: "Écrire et vendre son premier ebook", author: "Grâce Mbala", category: "Création", level: "Débutant", price: 10000, lessons: 11 },
  { id: "c7", title: "Créer un site sans coder", author: "Yao Kouassi", category: "Tech & IA", level: "Débutant", price: 12000, lessons: 14 },
  { id: "c8", title: "Construire sa marque personnelle", author: "Fatou Ndiaye", category: "Marketing", level: "Tous niveaux", price: 0, lessons: 8 },
];

export const products: Product[] = [
  { id: "p1", title: "Pack 50 templates Canva", type: "Template", price: 5000, stock: "Illimité", seller: "Fatou Ndiaye", summary: "Publications et stories prêtes à personnaliser." },
  { id: "p2", title: "Guide : vendre en FCFA", type: "Ebook", price: 3000, stock: "Illimité", seller: "Kofi Mensah", summary: "Prix, Mobile Money et premières ventes." },
  { id: "p3", title: "Coaching 1 h en visio", type: "Coaching", price: 20000, stock: "5 créneaux", seller: "Awa Diallo", summary: "Un plan d'action clair pour votre projet." },
  { id: "p4", title: "Presets Lightroom Afro Glow", type: "Fichier", price: 4000, stock: "Illimité", seller: "Yao Kouassi", summary: "12 réglages pour des portraits lumineux." },
  { id: "p5", title: "Kit du créateur vidéo", type: "Bundle", price: 15000, stock: "Illimité", seller: "Jooel", summary: "Transitions, musiques libres et modèles de miniatures." },
  { id: "p6", title: "Licence plugin de réservation", type: "Licence", price: 25000, stock: "Illimité", seller: "Ibrahim Sow", summary: "Prise de rendez-vous pour votre site." },
  { id: "p7", title: "Ebook : 30 idées de contenus", type: "Ebook", price: 2000, stock: "Illimité", seller: "Grâce Mbala", summary: "Un mois de publications sans page blanche." },
  { id: "p8", title: "Modèle Notion « Business »", type: "Template", price: 6000, stock: "Illimité", seller: "Mariam Traoré", summary: "Clients, ventes et tâches au même endroit." },
];

export const members: Member[] = [
  { id: "m1", name: "Awa Diallo", role: "Formatrice e-commerce", city: "Dakar", skills: ["Business", "Vente"] },
  { id: "m2", name: "Kofi Mensah", role: "Expert Mobile Money", city: "Accra", skills: ["Business", "Paiement"] },
  { id: "m3", name: "Mariam Traoré", role: "Dev produit IA", city: "Abidjan", skills: ["Tech", "IA"] },
];

export const communities: Community[] = [
  { id: "k1", name: "Entrepreneurs Okours", description: "Chiffres, retours d'expérience et entraide.", members: 1284 },
  { id: "k2", name: "Créateurs de contenu", description: "Montage, scripts, miniatures et publication.", members: 846 },
  { id: "k3", name: "Dev & IA", description: "Outils, prompts et projets construits avec l'IA.", members: 412 },
];

export const formatPrice = (n: number) => (n === 0 ? "Gratuit" : `${n.toLocaleString("fr-FR")} FCFA`);
