/**
 * Abonnements Okours (facturation mensuelle, en USD) et commission sur les ventes.
 * Montants fixés par Jooel : Créateur 25 $, Créateur Pro 50 $, Membre 109 $.
 * La conversion vers la devise locale demande un taux de change, pas encore branché.
 */
export type PlanId = "visiteur" | "createur" | "createur_pro" | "membre";

export type Plan = {
  id: PlanId;
  name: string;
  summary: string;
  features: string[];
  monthlyPriceUsd: number;
};

export const SALES_COMMISSION_RATE = 0.02; // 2 %

export const plans: Plan[] = [
  {
    id: "visiteur",
    name: "Visiteur",
    summary: "Achetez des cours et des produits auprès des créateurs.",
    features: ["Achats de cours et produits", "Accès au réseau", "Rejoindre des communautés"],
    monthlyPriceUsd: 0,
  },
  {
    id: "createur",
    name: "Créateur",
    summary: "Vendez vos produits sur Okours, avec les informations de paiement de la plateforme.",
    features: ["Publier des produits et services", "Informations de paiement Okours", "Commission de 2 % sur les ventes"],
    monthlyPriceUsd: 25,
  },
  {
    id: "createur_pro",
    name: "Créateur Pro",
    summary: "Vendez avec vos propres moyens de paiement.",
    features: ["Tout le plan Créateur", "Intégration de vos moyens de paiement", "Commission de 2 % sur les ventes"],
    monthlyPriceUsd: 50,
  },
  {
    id: "membre",
    name: "Membre",
    summary: "Vendez, et créez votre propre communauté sous forme de serveur.",
    features: ["Tout le plan Créateur Pro", "Créer des serveurs de communauté", "Commission de 2 % sur les ventes"],
    monthlyPriceUsd: 109,
  },
];

/** Commission prélevée par Okours sur un montant de vente, arrondie à l'unité la plus proche. */
export const commissionOn = (amount: number) => Math.round(amount * SALES_COMMISSION_RATE);
