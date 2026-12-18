import { NextResponse, type NextRequest } from "next/server";
import { confirmSale, PaymentError, paymentToken, serverDb } from "@/lib/chariow-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Page de retour : vérifie la vente chez Chariow pour le paiement « ref » de l'utilisateur connecté. */
export async function POST(req: NextRequest) {
  try {
    const jwt = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
    if (!jwt) throw new PaymentError("Connectez-vous.", 401);
    const { data: auth } = await serverDb(jwt).auth.getUser(jwt);
    if (!auth.user) throw new PaymentError("Session expirée : reconnectez-vous.", 401);

    const { ref } = (await req.json().catch(() => ({}))) as { ref?: string };
    if (!ref || !/^[0-9a-f-]{36}$/i.test(ref)) throw new PaymentError("Référence invalide.");
    const { data, error } = await serverDb().rpc("payment_lookup", { p_token: paymentToken(), p_id: ref });
    if (error) throw new PaymentError("Vérification impossible.", 500);
    const pay = (data as { user_id: string; kind: string; plan: string | null; chariow_sale_id: string | null; status: string }[])[0];
    if (!pay || pay.user_id !== auth.user.id) throw new PaymentError("Paiement introuvable.", 404);

    const status = pay.status === "payee" || !pay.chariow_sale_id ? pay.status : await confirmSale(pay.chariow_sale_id);
    return NextResponse.json({ status: status === "deja_payee" ? "payee" : status, kind: pay.kind, plan: pay.plan });
  } catch (e) {
    const err = e instanceof PaymentError ? e : new PaymentError("Erreur inattendue, réessayez.", 500);
    if (!(e instanceof PaymentError)) console.error("verifier", e);
    return NextResponse.json({ error: err.message }, { status: err.status });
  }
}
