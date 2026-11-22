import nodemailer from "nodemailer";
import { env } from "../config/env.js";
import { logger } from "../observability/logger.js";

export interface Mailer {
  sendResetCode(to: string, code: string): Promise<void>;
}

export class FakeMailer implements Mailer {
  public sent: Array<{ to: string; code: string }> = [];
  async sendResetCode(to: string, code: string): Promise<void> {
    this.sent.push({ to, code });
  }
}

export class SmtpMailer implements Mailer {
  private transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
  });

  async sendResetCode(to: string, code: string): Promise<void> {
    const from = env.MAIL_FROM.includes("@") ? env.MAIL_FROM : env.SMTP_USER || env.MAIL_FROM;
    try {
      await this.transporter.sendMail({
        from,
        to,
        subject: "Blurt password reset code",
        text: `Your Blurt password reset code is ${code}. It expires in 10 minutes.`,
      });
    } catch (err) {
      logger.error({ err, to }, "failed to send password reset email");
      if (env.NODE_ENV === "production") throw err;
      // In dev, log the code so the flow is testable without working SMTP.
      logger.warn({ to, code }, "dev fallback: password reset code");
    }
  }
}
