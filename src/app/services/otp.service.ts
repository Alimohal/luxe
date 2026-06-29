import { Injectable } from '@angular/core';

const BREVO_API_KEY    = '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';
const SENDER_EMAIL     = 'alimohal8282@gmail.com';
const SENDER_NAME      = 'LUXE';

@Injectable({ providedIn: 'root' })
export class OtpService {

  private otp       = '';
  private expiresAt = 0;

  generate(): string {
    this.otp       = Math.floor(100000 + Math.random() * 900000).toString();
    this.expiresAt = Date.now() + 5 * 60 * 1000;
    return this.otp;
  }

  async send(email: string): Promise<void> {
    const code = this.generate();

    const response = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        'api-key': BREVO_API_KEY,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        sender: { name: SENDER_NAME, email: SENDER_EMAIL },
        to: [{ email }],
        subject: 'Your LUXE Verification Code',
        htmlContent: `
          <div style="font-family:Arial,sans-serif;max-width:400px;margin:auto;padding:32px;border-radius:16px;background:#f8f7ff;border:1px solid #e2e8f0">
            <h2 style="color:#1a202c;margin:0 0 8px">✦ LUXE</h2>
            <p style="color:#64748b;margin:0 0 24px">Your verification code</p>
            <div style="background:#4f46e5;border-radius:12px;padding:20px;text-align:center;letter-spacing:12px;font-size:32px;font-weight:800;color:white">
              ${code}
            </div>
            <p style="color:#94a3b8;font-size:13px;margin:16px 0 0;text-align:center">
              This code expires in 5 minutes. Do not share it with anyone.
            </p>
          </div>
        `,
      }),
    });

    if (!response.ok) {
      const err = await response.json();
      throw new Error(err?.message ?? 'Failed to send OTP');
    }
  }

  verify(input: string): boolean {
    if (Date.now() > this.expiresAt) return false;
    return input.trim() === this.otp;
  }

  clear() {
    this.otp       = '';
    this.expiresAt = 0;
  }
}
