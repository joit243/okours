import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { chariow, confirmSale, PaymentError, paymentToken, planProduct, serverDb } from "@/lib/chariow-server";
import { plans, type PlanId } from "@/lib/plans";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Body = {
  kind?: "abonnement" | "produit";
  plan?: PlanId;
  productId?: string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  countryCode?: string;
};

type CheckoutResponse = {
  data: {
    step: "payment" | "completed" | "already_purchased";
    message: string | null;
    purchase: { id: string; amount?: { value: number; currency: string } } | null;
    payment: { checkout_url: string | null };
  };
};

/** Adresses https d'Okours autorisées à afficher la page de paiement Chariow (4 au maximum). */
function embedOrigins(origin: string): string[] {
  const list = [origin, "https://okours-okours.vercel.app", "https://okours-git-espace-admin-okours.vercel.app"]
    .map((o) => o.toLowerCase().replace(/\/+$/, ""))
    .filter((o) => /^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(o));
  return [...new Set(list)].slice(0, 4);
}

const clean = (s: unknown, max = 50) => (typeof s === "string" ? s.trim().slice(0, max) : "");

/** Lance un paiement Chariow pour l'utilisateur connecté et renvoie l'adresse de la page de paiement. */
export async function POST(req: NextRequest) {
  try {
    const jwt = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!jwt) throw new PaymentError("Connectez-vous pour payer.", 401);
    const db = serverDb(jwt);
    const { data: auth } = await db.auth.getUser(jwt);
    const user = auth.user;
    if (!user?.email) throw new PaymentError("Session expirée : reconnectez-vous.", 401);

    const b = (await req.json().catch(() => ({}))) as Body;
    const firstName = clean(b.firstName), lastName = clean(b.lastName);
    const phone = clean(b.phone, 20).replace(/\D/g, "");
    const countryCode = clean(b.countryCode, 2).toUpperCase();
    if (!firstName || !lastName) throw new PaymentError("Indiquez votre prénom et votre nom.");
    if (phone.length < 6) throw new PaymentError("Indiquez un numéro de téléphone valide (chiffres uniquement).");
    if (!/^[A-Z]{2}$/.test(countryCode)) throw new PaymentError("Choisissez le pays de votre numéro.");

    const { data: me } = await db.from("profiles").select("is_suspended").eq("id", user.id).maybeSingle();
    if ((me as { is_suspended?: boolean } | null)?.is_suspended) throw new PaymentError("Votre compte est suspendu.", 403);

    let chariowProduct: string | null = null;
    let productId: string | null = null;
    let plan: PlanId | null = null;
    if (b.kind === "abonnement") {
      const p = plans.find((x) => x.id === b.plan && x.monthlyPriceUsd > 0);
      if (!p) throw new PaymentError("Formule inconnue.");
      plan = p.id;
      chariowProduct = planProduct(p.id);
      if (!chariowProduct) throw new PaymentError(`Le paiement de la formule ${p.name} n'est pas encore relié à Chariow.`, 409);
    } else if (b.kind === "produit") {
      if (!b.productId || !/^[0-9a-f-]{36}$/i.test(b.productId)) throw new PaymentError("Ce produit n'est pas encore disponible à l'achat en ligne.", 409);
      const { data: prod } = await db.from("products").select("id, published, chariow_product_id").eq("id", b.productId).maybeSingle();
      const row = prod as { id: string; published: boolean; chariow_product_id: string | null } | null;
      if (!row?.published) throw new PaymentError("Produit introuvable ou non publié.", 404);
      if (!row.chariow_product_id) throw new PaymentError("Ce produit n'est pas encore relié au paiement Chariow.", 409);
      productId = row.id;
      chariowProduct = row.chariow_product_id;
    } else {
      throw new PaymentError("Demande invalide.");
    }

    const ref = randomUUID();
    const origin = req.nextUrl.origin;
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
    const { data: co } = await chariow<CheckoutResponse>("/checkout", {
      method: "POST",
      body: {
        product_id: chariowProduct,
        email: user.email,
        first_name: firstName,
        last_name: lastName,
        phone: { number: phone, country_code: countryCode },
        redirect_url: `${origin}/paiement/merci?ref=${ref}`,
        // La page de paiement Chariow s'affiche dans une fenêtre sur Okours (iframe autorisée pour ces adresses).
        embed_origins: embedOrigins(origin),
        custom_metadata: { okours_ref: ref, user_id: user.id, kind: b.kind, ...(plan ? { plan } : {}), ...(productId ? { product_id: productId } : {}) },
        ...(ip ? { customer_ip: ip } : {}),
      },
    });

    if (co.step === "already_purchased" || !co.purchase) {
      return NextResponse.json({ status: "deja_achete", message: "Vous avez déjà acheté ce produit : il est disponible dans votre espace client Chariow." });
    }
    const { error } = await serverDb().rpc("payment_start", {
      p_token: paymentToken(), p_id: ref, p_user: user.id, p_kind: b.kind, p_plan: plan,
      p_product: productId, p_chariow_product: chariowProduct, p_sale: co.purchase.id,
      p_amount: co.purchase.amount?.value ?? null, p_currency: co.purchase.amount?.currency ?? null,
    });
    if (error) throw new PaymentError("Enregistrement du paiement impossible.", 500);

    if (co.step === "completed") {
      await confirmSale(co.purchase.id);
      return NextResponse.json({ status: "payee", redirect: `/paiement/merci?ref=${ref}` });
    }
    if (!co.payment.checkout_url) throw new PaymentError("Chariow n'a pas renvoyé de page de paiement.", 502);
    return NextResponse.json({ status: "paiement", url: co.payment.checkout_url, ref });
  } catch (e) {
    const err = e instanceof PaymentError ? e : new PaymentError("Erreur inattendue, réessayez.", 500);
    if (!(e instanceof PaymentError)) console.error("checkout", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
