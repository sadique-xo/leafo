import { getAdminEmail } from "@/lib/auth/admin";

type Email = { subject: string; text: string; replyTo?: string };

/**
 * Sends a plain-text email to the Leafo team through Resend.
 * Never throws: returns false if email is not set up or the send fails.
 */
export async function sendTeamEmail({ subject, text, replyTo }: Email): Promise<boolean> {
  const key = process.env.RESEND_API_KEY;
  if (!key) {
    console.warn("[sendTeamEmail] RESEND_API_KEY is not set, email skipped");
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: process.env.INQUIRY_EMAIL_FROM || "Leafo website <onboarding@resend.dev>",
        to: [process.env.INQUIRY_EMAIL_TO || getAdminEmail()],
        subject: subject.replace(/\s+/g, " ").slice(0, 200),
        text,
        ...(replyTo ? { reply_to: replyTo } : {}),
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) console.error("[sendTeamEmail] Resend returned", res.status);
    return res.ok;
  } catch (e) {
    console.error("[sendTeamEmail]", e instanceof Error ? e.name : "failed");
    return false;
  }
}
