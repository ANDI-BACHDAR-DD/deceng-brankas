export const dynamic = "force-dynamic";

/**
 * Called once a day by Vercel Cron. The database looks at the clock itself every hour, so this is the second pair of eyes, and the visit
 * that keeps a free Supabase project from falling asleep. It takes no input and does nothing that the clock wouldn't do anyway, so it
 * needs no secret.
 */
export async function GET(): Promise<Response> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ ok: false, reason: "not connected" }, { status: 503 });
  try {
    const response = await fetch(`${url}/rest/v1/rpc/deceng_brankas_tick`, { method: "POST", headers: { apikey: key, "Content-Type": "application/json" }, body: "{}", cache: "no-store" });
    if (!response.ok) throw new Error(`The database answered ${response.status}`);
    return Response.json({ ok: true, checkedAt: (await response.json()) as string });
  } catch (problem) {
    console.error("The heartbeat check failed.", problem);
    return Response.json({ ok: false }, { status: 502 });
  }
}
