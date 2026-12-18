// Parcours de l'académie : regroupent les cours par thème (catégorie du cours).
export type Track = { id: string; category: string; title: string; summary: string; topics: string[] };

export const tracks: Track[] = [
  { id: "business", category: "Business", title: "Business et e-commerce", summary: "Lancer une activité rentable et vendre en ligne, même avec un petit budget.",
    topics: ["Trouver son offre", "Boutique en ligne", "Mobile Money et paiements", "Gestion et prix"] },
  { id: "creation", category: "Création", title: "Création de contenu", summary: "Produire des vidéos, ebooks et formations qui se vendent.",
    topics: ["Montage vidéo", "Écriture d'ebook", "Tournage au smartphone", "Formations en ligne"] },
  { id: "tech", category: "Tech & IA", title: "Tech et intelligence artificielle", summary: "Gagner du temps avec les bons outils, sans être développeur.",
    topics: ["IA générative", "Sites sans code", "Automatisations", "Outils du créateur"] },
  { id: "marketing", category: "Marketing", title: "Marketing digital", summary: "Attirer des clients et construire une marque qui inspire confiance.",
    topics: ["Réseaux sociaux", "Publicité payante", "Marque personnelle", "Tunnel de vente"] },
];
