// Server-only email service via Resend.
// Failures are logged but never thrown to the caller — payment processing
// must not depend on email delivery.
import { Resend } from "resend";
import { render } from "@react-email/render";
import {
  ReceiptEmail,
  type ReceiptEmailProps,
} from "@/emails/ReceiptEmail";
import { CONTACT } from "@/lib/site";

const apiKey = process.env.RESEND_API_KEY;

// Default sender. Once you verify a custom domain in Resend, set
// EMAIL_FROM in the environment to e.g. "Warit Biology <noreply@your-domain.com>".
const fromAddress =
  process.env.EMAIL_FROM ?? "Warit Biology <onboarding@resend.dev>";

let client: Resend | null = null;
function getClient(): Resend | null {
  if (!apiKey) return null;
  if (!client) client = new Resend(apiKey);
  return client;
}

export type SendReceiptArgs = ReceiptEmailProps & {
  to: string;
};

export async function sendReceiptEmail(args: SendReceiptArgs): Promise<void> {
  const resend = getClient();
  if (!resend) {
    console.warn("[email] RESEND_API_KEY missing — skipping receipt email");
    return;
  }
  try {
    const html = await render(ReceiptEmail(args));
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: args.to,
      // The receipt says "just reply to this email", so replies must reach us.
      replyTo: CONTACT.email,
      subject: `ใบเสร็จคำสั่งซื้อ #${args.orderId.slice(0, 8)} — Warit Biology`,
      html,
    });
    if (error) {
      console.error("[email] resend returned error", error);
    }
  } catch (e) {
    console.error("[email] failed to send receipt", e);
  }
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Short plain alert to the admins (e.g. a duplicate payment). Never throws. */
export async function sendAdminAlertEmail(args: {
  to: string[];
  subject: string;
  lines: string[];
  link?: { href: string; label: string };
}): Promise<void> {
  const resend = getClient();
  if (!resend || args.to.length === 0) {
    if (!resend) console.warn("[email] RESEND_API_KEY missing — skipping admin alert");
    return;
  }
  const body = args.lines.map((l) => `<p style="margin:0 0 10px">${escapeHtml(l)}</p>`).join("");
  const button = args.link
    ? `<p style="margin:18px 0 0"><a href="${escapeHtml(args.link.href)}" style="background:#015639;color:#ffffff;padding:10px 18px;border-radius:999px;text-decoration:none;font-weight:600">${escapeHtml(args.link.label)}</a></p>`
    : "";
  try {
    const { error } = await resend.emails.send({
      from: fromAddress,
      to: args.to,
      subject: args.subject,
      html: `<div style="font-family:sans-serif;font-size:15px;line-height:1.6;color:#0f172a">${body}${button}</div>`,
    });
    if (error) console.error("[email] admin alert returned error", error);
  } catch (e) {
    console.error("[email] failed to send admin alert", e);
  }
}
