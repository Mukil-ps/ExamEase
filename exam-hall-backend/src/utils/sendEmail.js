import nodemailer from "nodemailer";

/**
 * ONE transporter, reused for every email the app sends (OTP codes,
 * password reset links, booking confirmations). Configured from .env so
 * swapping email providers later never touches the calling code.
 *
 * "Real-time" here means: the moment a request is made (registering,
 * forgetting a password), this function is awaited and the email is sent
 * immediately -- there's no batching, no queue, no delay. For a production
 * app handling heavy volume you'd eventually move this to a background job
 * queue, but for this project's scale, sending directly is simpler and fine.
 */
const transporter = nodemailer.createTransport({
  host: process.env.SMTP_HOST,
  port: Number(process.env.SMTP_PORT || 587),
  secure: false,
  auth: {
    user: process.env.SMTP_USER,
    pass: process.env.SMTP_PASS,
  },
});

export async function sendEmail({ to, subject, html }) {
  if (!process.env.SMTP_USER) {
    // Dev fallback: if no email credentials are configured yet, just log
    // it to the console instead of crashing -- lets you test the OTP flow
    // locally before setting up real SMTP credentials.
    console.log(`[DEV EMAIL] To: ${to} | Subject: ${subject}\n${html}`);
    return;
  }

  await transporter.sendMail({
    from: `"ExamEase" <${process.env.SMTP_USER}>`,
    to,
    subject,
    html,
  });
}

export function otpEmailTemplate(code) {
  return `<p>Your ExamEase verification code is:</p>
          <h2 style="letter-spacing:4px">${code}</h2>
          <p>This code expires in 5 minutes. If you didn't request this, ignore this email.</p>`;
}
