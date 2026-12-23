import "server-only";

/**
 * Sends mail through Resend's HTTP API when RESEND_API_KEY and EMAIL_FROM are set.
 * Without them (local development) the message is printed to the server log instead.
 */
export async function sendEmail(to: string, subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.EMAIL_FROM;
  if (!key || !from) {
    console.info(`[email] to=${to} subject=${JSON.stringify(subject)}\n${text}`);
    return;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to, subject, text }),
  });
  if (!res.ok) console.error(`[email] Resend responded ${res.status}: ${await res.text()}`);
}

export const emailConfigured = () => !!process.env.RESEND_API_KEY && !!process.env.EMAIL_FROM;
