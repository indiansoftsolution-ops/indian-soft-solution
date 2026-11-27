import { NextResponse } from 'next/server'
import nodemailer from 'nodemailer'

function generateOtp(): string {
  return String(Math.floor(100000 + Math.random() * 900000))
}

function buildOtpEmailContent(otp: string, recipientEmail: string) {
  const year = new Date().getFullYear()

  const text = `Hello Admin,

A sign-in attempt was initiated for your Indian Soft Solution Admin Portal (${recipientEmail}).
Your 6-digit One-Time Password (OTP) is: ${otp}

Important Security Details:
• This OTP is valid for 10 minutes and can be used only once.
• For your account safety, never share this verification code with anyone.
• If you did not request this login, please ignore this email and immediately update your Admin Portal password.

Warm regards,
Security & IT Team
Indian Soft Solution
Innovative Ideas... Smart Solutions...
Website: https://indiansoftsolution.com`

  const html = `
    <div style="font-family: Arial, Helvetica, sans-serif; background-color: #faf6f2; padding: 28px 16px;">
      <div style="max-width: 520px; margin: 0 auto; background-color: #ffffff; border: 1px solid #efe2dc; border-radius: 16px; overflow: hidden; box-shadow: 0 8px 24px rgba(72, 0, 12, 0.08);">
        <div style="background: linear-gradient(135deg, #7a000e, #4e0009); padding: 20px 24px; color: #ffffff;">
          <h2 style="margin: 0; font-size: 20px; font-weight: 800; letter-spacing: 0.3px;">
            Indian Soft <span style="color: #f5b82e;">Solution</span>
          </h2>
          <p style="margin: 4px 0 0; font-size: 11px; color: rgba(255,255,255,0.8); font-style: italic;">
            Innovative Ideas... Smart Solutions...
          </p>
        </div>

        <div style="padding: 24px;">
          <p style="margin: 0 0 10px; font-size: 14px; font-weight: 700; color: #3b0007;">
            Hello Admin,
          </p>
          <p style="margin: 0 0 18px; font-size: 13px; line-height: 1.6; color: #475569;">
            A sign-in attempt was initiated for <strong>${recipientEmail}</strong> on the <strong>Indian Soft Solution Admin Portal</strong>. Use the 6-digit One-Time Password (OTP) below to complete verification:
          </p>

          <div style="background: #fff6e8; border: 1.5px solid #eba834; border-radius: 12px; padding: 16px; text-align: center; margin-bottom: 18px;">
            <span style="display: block; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.4px; color: #8b0010; margin-bottom: 6px;">
              Verification Code
            </span>
            <span style="font-size: 28px; font-weight: 900; letter-spacing: 8px; color: #4e0009;">
              ${otp}
            </span>
          </div>

          <div style="background-color: #fcf9f7; border-left: 3px solid #8b0010; padding: 12px 14px; border-radius: 6px; margin-bottom: 16px;">
            <p style="margin: 0 0 6px; font-size: 12px; font-weight: 700; color: #3b0007;">
              Security Notice:
            </p>
            <ul style="margin: 0; padding-left: 16px; font-size: 12px; line-height: 1.6; color: #64748b;">
              <li>This OTP is valid for <strong>10 minutes</strong> and can only be used once.</li>
              <li>Do not share this code with anyone. Indian Soft Solution never asks for your OTP.</li>
              <li>If you did not request this login, please ignore this email and change your admin password immediately.</li>
            </ul>
          </div>

          <p style="margin: 0; font-size: 12.5px; line-height: 1.5; color: #475569;">
            Warm regards,<br />
            <strong style="color: #3b0007;">Indian Soft Solution Security Team</strong>
          </p>
        </div>

        <div style="background-color: #f8f2ee; border-top: 1px solid #efe2dc; padding: 12px 24px; text-align: center; font-size: 11px; color: #64748b;">
          © ${year} Indian Soft Solution • <a href="https://indiansoftsolution.com" style="color: #8b0010; text-decoration: none; font-weight: 700;">indiansoftsolution.com</a>
        </div>
      </div>
    </div>
  `

  return { text, html }
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { email?: string }
    const recipientEmail = (body?.email || '').trim()

    if (!recipientEmail || !recipientEmail.includes('@')) {
      return NextResponse.json(
        { error: 'Valid admin email is required to send OTP.' },
        { status: 400 }
      )
    }

    const otp = generateOtp()
    const { text, html } = buildOtpEmailContent(otp, recipientEmail)

    // Option A: SMTP via Nodemailer (if configured in environment variables)
    const smtpHost = process.env.SMTP_HOST
    const smtpPort = Number(process.env.SMTP_PORT || 587)
    const smtpUser = process.env.SMTP_USER
    const smtpPass = process.env.SMTP_PASS
    const fromAddress =
      process.env.SMTP_FROM || smtpUser || 'no-reply@indiansoftsolution.com'

    if (smtpHost && smtpUser && smtpPass) {
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: {
          user: smtpUser,
          pass: smtpPass,
        },
      })

      await transporter.sendMail({
        from: `"Indian Soft Solution" <${fromAddress}>`,
        to: recipientEmail,
        subject: 'Your Admin Two-Factor Verification OTP - Indian Soft Solution',
        text,
        html,
      })

      return NextResponse.json({
        sentViaEmail: true,
        otp,
        message: `6-digit OTP has been sent to ${recipientEmail}.`,
      })
    }

    // Option B: Resend API (if RESEND_API_KEY is configured)
    const resendApiKey = process.env.RESEND_API_KEY
    if (resendApiKey) {
      const resendRes = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendApiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from:
            process.env.RESEND_FROM ||
            'Indian Soft Solution <onboarding@resend.dev>',
          to: [recipientEmail],
          subject: 'Your Admin Two-Factor Verification OTP - Indian Soft Solution',
          text,
          html,
        }),
      })

      if (resendRes.ok) {
        return NextResponse.json({
          sentViaEmail: true,
          otp,
          message: `6-digit OTP has been sent to ${recipientEmail}.`,
        })
      }
    }

    // Fallback when neither SMTP nor Resend env is configured yet
    return NextResponse.json({
      sentViaEmail: false,
      otp,
      message: `Email service not configured yet. Use OTP ${otp} for ${recipientEmail} (configure SMTP_HOST / SMTP_USER / SMTP_PASS or RESEND_API_KEY for live email delivery).`,
    })
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : 'Failed to send 2FA verification OTP via email.',
      },
      { status: 500 }
    )
  }
}