import dotenv from 'dotenv';
dotenv.config();

/**
 * Dispatch transactional email via Brevo REST API (or fallback simulator)
 */
export async function sendEmail({
  to,
  recipientName = 'Ka-Budget',
  subject,
  html,
  text
}) {
  if (!to || !to.includes('@')) {
    return { success: false, reason: 'Invalid or missing email address' };
  }

  const messageContent = text || subject;
  let deliveryStatus = 'simulated';

  const brevoApiKey = process.env.BREVO_API_KEY;
  const senderEmail = process.env.BREVO_SENDER_EMAIL || 'jeraldpalecpec05@gmail.com';
  const senderName = process.env.BREVO_SENDER_NAME || 'BudgetPH Security';

  if (brevoApiKey && !brevoApiKey.includes('placeholder')) {
    try {
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'accept': 'application/json',
          'api-key': brevoApiKey,
          'content-type': 'application/json'
        },
        body: JSON.stringify({
          sender: { name: senderName, email: senderEmail },
          to: [{ email: to.trim().toLowerCase(), name: recipientName }],
          subject,
          htmlContent: html || `<div style="font-family: Arial, sans-serif; padding: 20px;">${messageContent}</div>`,
          textContent: messageContent
        })
      });

      if (res.ok) {
        deliveryStatus = 'sent';
        console.log(`\n🚀 [BREVO EMAIL SENT] To: ${to} (${recipientName}) | Status: 200 OK\n`);
      } else {
        const errText = await res.text();
        console.warn(`[EmailService] Brevo API returned error ${res.status}:`, errText);
        deliveryStatus = 'failed';
      }
    } catch (err) {
      console.warn('[EmailService] Brevo email dispatch connection error:', err.message);
      deliveryStatus = 'failed';
    }
  } else {
    console.log(`\n📧 [EMAIL SIMULATOR] To: ${to} (${recipientName}) | Subject: "${subject}"`);
    console.log(`   Preview: "${messageContent.slice(0, 120)}..."\n`);
  }

  return {
    success: deliveryStatus === 'sent',
    status: deliveryStatus,
    recipient: to,
    subject
  };
}

/**
 * Send Password Reset OTP Email with Branded HTML Template
 */
export async function sendPasswordResetOTP({ user, otpCode, resetToken }) {
  const subject = `[BudgetPH] Password Reset Verification Code: ${otpCode}`;
  const textMessage = `BudgetPH Security: Your 6-digit password reset verification code is: ${otpCode}. Valid for 15 minutes. Do not share this code with anyone.`;

  const emailHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: auto; padding: 32px 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff; color: #0f172a;">
      <div style="text-align: center; margin-bottom: 24px;">
        <div style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background: linear-gradient(135deg, #10b981, #0d9488); color: #ffffff; font-size: 22px; font-weight: 900;">
          ₱
        </div>
        <h1 style="font-size: 20px; font-weight: 800; margin: 12px 0 4px 0; color: #0f172a; letter-spacing: -0.5px;">
          BudgetPH Security
        </h1>
        <p style="font-size: 13px; color: #64748b; margin: 0;">
          Account Password Recovery
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 20px 0;" />

      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 16px;">
        Kumusta, <strong>${user.name || 'Ka-Budget'}</strong>,
      </p>
      <p style="font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px;">
        Nakatanggap kami ng kahilingan na i-reset ang password ng iyong BudgetPH account. Gamitin ang 6-digit verification code sa ibaba upang itakda ang iyong bagong password:
      </p>

      <div style="text-align: center; margin: 28px 0;">
        <div style="display: inline-block; padding: 16px 36px; background-color: #f0fdf4; border: 2px dashed #10b981; border-radius: 12px; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #047857; font-family: 'Courier New', Courier, monospace;">
          ${otpCode}
        </div>
      </div>

      <div style="background-color: #f8fafc; border-radius: 10px; padding: 14px 16px; margin-bottom: 24px;">
        <p style="font-size: 12px; color: #64748b; margin: 0; line-height: 1.5;">
          ⏱️ <strong>Paalala:</strong> Ang code na ito ay may bisa lamang sa loob ng <strong>15 minuto</strong>. Kung hindi ikaw ang humiling nito, balewalain ang mensaheng ito; mananatiling ligtas ang iyong account.
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 24px 0 16px 0;" />
      
      <p style="font-size: 11px; text-align: center; color: #94a3b8; margin: 0;">
        BudgetPH · Automated Financial Co-Pilot for Filipino Families · Do not reply to this email.
      </p>
    </div>
  `;

  return sendEmail({
    to: user.email,
    recipientName: user.name || 'Ka-Budget',
    subject,
    html: emailHtml,
    text: textMessage
  });
}

/**
 * Send Registration Activation OTP Email
 */
export async function sendRegistrationOTP({ name, email, otpCode }) {
  const subject = `[BudgetPH] Account Activation Verification Code: ${otpCode}`;
  const textMessage = `BudgetPH Security: Welcome, ${name || 'Ka-Budget'}! Your 6-digit account activation verification code is: ${otpCode}. Valid for 15 minutes.`;

  const emailHtml = `
    <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; max-width: 520px; margin: auto; padding: 32px 24px; border: 1px solid #e2e8f0; border-radius: 16px; background-color: #ffffff; color: #0f172a;">
      <div style="text-align: center; margin-bottom: 24px;">
        <div style="display: inline-block; width: 44px; height: 44px; line-height: 44px; border-radius: 12px; background: linear-gradient(135deg, #10b981, #0d9488); color: #ffffff; font-size: 22px; font-weight: 900;">
          ₱
        </div>
        <h1 style="font-size: 20px; font-weight: 800; margin: 12px 0 4px 0; color: #0f172a; letter-spacing: -0.5px;">
          Maligayang Pagdating sa BudgetPH!
        </h1>
        <p style="font-size: 13px; color: #64748b; margin: 0;">
          Account Activation & Email Verification
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 20px 0;" />

      <p style="font-size: 15px; line-height: 1.6; color: #334155; margin-bottom: 16px;">
        Kumusta, <strong>${name || 'Ka-Budget'}</strong>! 👋
      </p>
      <p style="font-size: 14px; line-height: 1.6; color: #475569; margin-bottom: 24px;">
        Salamat sa pagsisimula ng iyong pag-budget sa BudgetPH. Upang ma-activate ang iyong account at mapatunayang totoo ang iyong email, gamitin ang 6-digit verification code sa ibaba:
      </p>

      <div style="text-align: center; margin: 28px 0;">
        <div style="display: inline-block; padding: 16px 36px; background-color: #f0fdf4; border: 2px dashed #10b981; border-radius: 12px; font-size: 32px; font-weight: 800; letter-spacing: 8px; color: #047857; font-family: 'Courier New', Courier, monospace;">
          ${otpCode}
        </div>
      </div>

      <div style="background-color: #f8fafc; border-radius: 10px; padding: 14px 16px; margin-bottom: 24px;">
        <p style="font-size: 12px; color: #64748b; margin: 0; line-height: 1.5;">
          ⏱️ <strong>Paalala:</strong> Ang code na ito ay may bisa sa loob ng <strong>15 minuto</strong>. Kapag nakumpirma mo ito, maaari mo nang simulan ang pag-set up ng iyong sahod cut-off at mga bayarin.
        </p>
      </div>

      <hr style="border: none; border-top: 1px solid #f1f5f9; margin: 24px 0 16px 0;" />
      
      <p style="font-size: 11px; text-align: center; color: #94a3b8; margin: 0;">
        BudgetPH · Automated Financial Co-Pilot for Filipino Families · Do not reply to this email.
      </p>
    </div>
  `;

  return sendEmail({
    to: email,
    recipientName: name || 'Ka-Budget',
    subject,
    html: emailHtml,
    text: textMessage
  });
}

export default {
  sendEmail,
  sendPasswordResetOTP,
  sendRegistrationOTP
};
