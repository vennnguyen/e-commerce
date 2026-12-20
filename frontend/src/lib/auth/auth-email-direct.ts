import "server-only";
import nodemailer from "nodemailer";

const TEXTS = {
  verification: {
    subject: "Xác thực email",
    intro: "Cảm ơn bạn đã đăng ký tài khoản! Vui lòng xác thực email để hoàn tất quá trình đăng ký.",
    button: "Xác thực email",
    outro: "Nếu bạn không tạo tài khoản này, vui lòng bỏ qua email này.",
  },
  "password-reset": {
    subject: "Đặt lại mật khẩu",
    intro: "Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn.",
    button: "Đặt lại mật khẩu",
    outro: "Link này sẽ hết hạn sau 1 giờ. Nếu bạn không yêu cầu đặt lại mật khẩu, vui lòng bỏ qua email này.",
  },
};

export type AuthEmailKind = keyof typeof TEXTS;

const escapeHtml = (text: string) =>
  text.replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Whether this server sends the emails itself instead of asking the backend. */
export const sendsDirectly = () =>
  Boolean(process.env.SMTP_USER && process.env.SMTP_PASS);

/**
 * Sends through Gmail from the Next.js server. Only for hosting where the
 * backend cannot: Render's free plan blocks the mail ports, Vercel does not.
 */
export async function sendAuthEmailDirectly(
  kind: AuthEmailKind,
  { to, name, url }: { to: string; name: string; url: string },
): Promise<void> {
  const { subject, intro, button, outro } = TEXTS[kind];
  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: process.env.SMTP_FROM || process.env.SMTP_USER,
    to,
    subject,
    text: `Xin chào ${name},\n\n${intro}\n\n${url}\n\n${outro}`,
    html: `<div style="font-family:Arial,sans-serif;max-width:600px;margin:0 auto">
  <h2>${subject}</h2>
  <p>Xin chào ${escapeHtml(name)},</p>
  <p>${intro}</p>
  <p style="text-align:center;margin:24px 0">
    <a href="${escapeHtml(url)}" style="background:#155dfc;color:#fff;padding:12px 24px;text-decoration:none;border-radius:5px;display:inline-block">${button}</a>
  </p>
  <p>${outro}</p>
</div>`,
  });
}
