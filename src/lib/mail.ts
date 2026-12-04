import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { headers } from "next/headers";
import { SITE_NAME } from "./site";

/**
 * Outgoing email over SMTP. Works with any SMTP provider; the defaults suit Gmail
 * (an account with 2-Step Verification and an App Password).
 *
 *   SMTP_USER   the sending account, e.g. lecturelibrary@gmail.com   (required)
 *   SMTP_PASS   its password / Gmail App Password                    (required)
 *   SMTP_HOST   default smtp.gmail.com
 *   SMTP_PORT   default 465 (SSL); 587 uses STARTTLS
 *   MAIL_FROM   default "<site name> <SMTP_USER>"
 */
export const emailConfigured = () => Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

/** In development without SMTP settings, emails are printed to the server console instead of sent. */
const devConsole = () => !emailConfigured() && process.env.NODE_ENV !== "production";

/** Whether students can be sent emails at all (always true in local development). */
export const emailAvailable = () => emailConfigured() || devConsole();

let transport: Transporter | null = null;
function getTransport() {
  if (!transport) {
    const port = Number(process.env.SMTP_PORT) || 465;
    transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port,
      secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 15_000,
    });
  }
  return transport;
}

export async function sendEmail(msg: { to: string; subject: string; text: string; html: string }) {
  if (devConsole()) {
    console.log(`\n[mail] SMTP is not configured; this email was not sent.\nTo: ${msg.to}\nSubject: ${msg.subject}\n\n${msg.text}\n`);
    return;
  }
  if (!emailConfigured()) throw new Error("SMTP_USER and SMTP_PASS are not set");
  const from = process.env.MAIL_FROM || `"${SITE_NAME.replace(/"/g, "")}" <${process.env.SMTP_USER}>`;
  await getTransport().sendMail({ from, ...msg });
}

/** The public address of the site, for links in emails: NEXT_PUBLIC_SITE_URL, else the current request's host. */
export async function siteUrl() {
  const fixed = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/+$/, "");
  if (fixed) return fixed;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}

/** "peter@gmail.com" → "pe•••@gmail.com", so a student can tell which inbox to check. */
export function maskEmail(email: string) {
  const [user, domain] = email.split("@");
  if (!domain) return email;
  return `${user.slice(0, Math.min(2, Math.max(1, user.length - 1)))}•••@${domain}`;
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function resetCodeEmail({ name, regNo, code, minutes, link }: { name: string; regNo: string; code: string; minutes: number; link: string }) {
  const first = name.split(/\s+/)[0] || name;
  const steps = [
    `Open the Forgot password page: ${link}`,
    `Under “Reset with a code from your email”, enter your registration number (${regNo}) and the 6-digit code above.`,
    "Type your new password twice. It must be at least 6 characters.",
    "Click “Reset my password”. You will be signed in straight away with your new password.",
  ];
  const subject = `Your ${SITE_NAME} password reset code`;
  const text = [
    `Hello ${first},`,
    "",
    `We received a request to reset the password for your ${SITE_NAME} account (registration number ${regNo}).`,
    "",
    `Your reset code is: ${code}`,
    "",
    "How to reset your password:",
    ...steps.map((s, i) => `${i + 1}. ${s}`),
    "",
    `The code works once and expires in ${minutes} minutes. If it expires, request a new one on the same page.`,
    "",
    "Did not ask for this? You can ignore this email: your password has not changed. Never share this code with anyone.",
    "",
    `${SITE_NAME}`,
  ].join("\n");
  const html = `<!doctype html><html><body style="margin:0;background:#f1f5f9;font-family:Segoe UI,Roboto,Helvetica,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:12px;padding:28px">
<tr><td>
<p style="margin:0 0 4px;font-size:13px;font-weight:600;color:#2449b4;text-transform:uppercase;letter-spacing:.05em">${esc(SITE_NAME)}</p>
<h1 style="margin:0 0 16px;font-size:20px">Reset your password</h1>
<p style="margin:0 0 12px;font-size:15px;line-height:1.5">Hello ${esc(first)},</p>
<p style="margin:0 0 20px;font-size:15px;line-height:1.5">We received a request to reset the password for your account (registration number <strong>${esc(regNo)}</strong>). Your reset code is:</p>
<p style="margin:0 0 20px;text-align:center"><span style="display:inline-block;padding:14px 22px;border:2px dashed #9db7f0;border-radius:10px;background:#eef4ff;font-family:Consolas,Menlo,monospace;font-size:30px;font-weight:700;letter-spacing:8px">${esc(code)}</span></p>
<p style="margin:0 0 8px;font-size:15px;font-weight:600">How to reset your password</p>
<ol style="margin:0 0 20px;padding-left:20px;font-size:15px;line-height:1.6">
<li>Open the <a href="${esc(link)}" style="color:#2449b4">Forgot password page</a>.</li>
${steps
  .slice(1)
  .map((s) => `<li>${esc(s)}</li>`)
  .join("\n")}
</ol>
<p style="margin:0 0 20px;text-align:center"><a href="${esc(link)}" style="display:inline-block;padding:12px 22px;border-radius:8px;background:#2449b4;color:#ffffff;font-weight:600;text-decoration:none">Reset my password</a></p>
<p style="margin:0 0 12px;font-size:13px;line-height:1.5;color:#475569">The code works once and expires in ${minutes} minutes. If it expires, request a new one on the same page.</p>
<p style="margin:0;font-size:13px;line-height:1.5;color:#475569">Did not ask for this? You can ignore this email: your password has not changed. Never share this code with anyone.</p>
</td></tr></table></td></tr></table></body></html>`;
  return { subject, text, html };
}
