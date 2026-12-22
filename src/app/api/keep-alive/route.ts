import { sendTeamEmail } from "@/lib/email/send-email";
import { createAdminClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

/** Called by Vercel Cron so the free Supabase project isn't paused for inactivity. */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  let problem: string | null = null;
  try {
    const { error } = await createAdminClient()
      .from("inquiries")
      .select("id")
      .limit(1)
      .abortSignal(AbortSignal.timeout(10000));
    if (error) problem = error.message || "query failed";
  } catch (e) {
    problem = e instanceof Error ? e.message : "query failed";
  }

  if (problem) {
    console.error("[keep-alive]", problem);
    await sendTeamEmail({
      subject: "Leafo database is not responding",
      text: "The website could not reach its Supabase database. It may be paused: sign in to Supabase and restore the project. Until then, inquiries arrive by email only.",
    });
    return Response.json({ ok: false }, { status: 503 });
  }
  return Response.json({ ok: true });
}
