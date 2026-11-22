import nodemailer from "nodemailer";
import { env } from "../config/env.js";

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
    await this.transporter.sendMail({
      from: env.MAIL_FROM || env.SMTP_USER,
      to,
      subject: "Blurt password reset code",
      text: `Your Blurt password reset code is ${code}. It expires in 10 minutes.`,
    });
  }
}
