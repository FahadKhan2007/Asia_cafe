const nodemailer = require('nodemailer');

const isSmtpConfigured = () =>
  Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASSWORD);

const sendEmail = async (options) => {
  if (isSmtpConfigured()) {
    const transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: Number(process.env.SMTP_PORT) === 465,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASSWORD
      }
    });

    const message = {
      from: `${process.env.FROM_NAME || 'ASIA CAFE'} <${process.env.FROM_EMAIL || 'noreply@asiacafe.pk'}>`,
      to: options.email,
      subject: options.subject,
      text: options.message,
      html: options.html
    };

    const info = await transporter.sendMail(message);
    return { delivered: true, simulated: false, messageId: info.messageId };
  }

  // Honest development fallback: logs only when SMTP credentials are not configured
  if (process.env.NODE_ENV !== 'test') {
    console.warn(
      `[EMAIL NOT SENT - SMTP UNCONFIGURED] Intended To: ${options.email} | Subject: ${options.subject}`
    );
  }
  return {
    delivered: false,
    simulated: true,
    reason: 'SMTP credentials not configured in environment'
  };
};

module.exports = sendEmail;
module.exports.isSmtpConfigured = isSmtpConfigured;
