import { NextResponse, type NextRequest } from "next/server";
import { createHmac, timingSafeEqual } from "node:crypto";
import { confirmSale, paymentToken, serverDb } from "@/lib/chariow-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Vérifie la signature Chariow (HMAC-SHA256 du corps brut, comparaison à temps constant). */
function signatureOk(raw: string, header: string | null, secret: string): boolean {
  if (!header?.startsWith("sha256=")) return false;
  const expected = createHmac("sha256", secret).update(raw, "utf8").digest();
  const given = Buffer.from(header.slice(7), "hex");
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Notification Chariow (Pulse). On ne croit jamais le contenu : la vente est relue chez Chariow
 * avant toute activation d'abonnement ou enregistrement de commande.
 */
export async function POST(req: NextRequest) {
  const secret = process.env.CHARIOW_PULSE_SECRET;
  if (!secret) return NextResponse.json({ error: "Pulse non configuré" }, { status: 503 });
  const raw = await req.text();
  if (!signatureOk(raw, req.headers.get("x-chariow-signature"), secret)) {
    return NextResponse.json({ error: "Signature invalide" }, { status: 401 });
  }
  let payload: { event?: string; sale?: { id?: string } };
  try { payload = JSON.parse(raw); } catch { return NextResponse.json({ error: "Corps invalide" }, { status: 400 }); }

  const saleId = payload.sale?.id;
  if (!saleId || !saleId.startsWith("sal_")) return NextResponse.json({ ok: true, ignored: true }); // test ou autre événement

  try {
    // La confirmation est idempotente : une notification répétée ne crédite jamais deux fois.
    const result = await confirmSale(saleId);
    const delivery = req.headers.get("x-pulse-delivery-id");
    if (delivery) await serverDb().rpc("pulse_seen", { p_token: paymentToken(), p_delivery: delivery.slice(0, 200) });
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error("pulse", e);
    return NextResponse.json({ error: "Traitement impossible" }, { status: 500 });
  }
}
