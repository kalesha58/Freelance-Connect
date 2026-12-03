const nodemailer = require('nodemailer');
const { otpEmail, BRAND } = require('./emailTemplates');

const parseSecure = (value) => String(value || '').toLowerCase() === 'true';

/** Sends through Resend when RESEND_API_KEY is set, otherwise through SMTP (older setup). */
async function sendEmail({ to, subject, html, text }) {
    if (process.env.RESEND_API_KEY) {
        const from = process.env.RESEND_FROM;
        if (!from) throw new Error('RESEND_FROM must be set (e.g. "Kaam Hub Connect <noreply@thebasicx.in>").');
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 15000);
        try {
            const res = await fetch('https://api.resend.com/emails', {
                method: 'POST',
                headers: {
                    Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ from, to: [to], subject, html, text }),
                signal: controller.signal,
            });
            if (!res.ok) {
                const body = await res.text().catch(() => '');
                throw new Error(`Email provider error (${res.status}): ${body.slice(0, 200)}`);
            }
            return;
        } finally {
            clearTimeout(timer);
        }
    }

    const { SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASS } = process.env;
    if (!SMTP_HOST || !SMTP_PORT || !SMTP_USER || !SMTP_PASS) {
        throw new Error('Email is not configured. Set RESEND_API_KEY and RESEND_FROM (or SMTP_* settings).');
    }
    const transporter = nodemailer.createTransport({
        host: SMTP_HOST,
        port: Number(SMTP_PORT),
        secure: parseSecure(SMTP_SECURE),
        auth: { user: SMTP_USER, pass: SMTP_PASS },
    });
    await transporter.sendMail({ from: process.env.SMTP_FROM || SMTP_USER, to, subject, html, text });
}

const sendVerificationOtpEmail = async ({ to, otp, name }) => {
    const { html, text } = otpEmail({
        heading: 'Verify your email',
        intro: `Welcome to ${BRAND}! Enter this code in the app to confirm your email address and finish setting up your account.`,
        otp,
        name,
        footerNote: "If you didn't create an account, you can ignore this email.",
    });
    await sendEmail({ to, subject: `${otp} is your ${BRAND} verification code`, html, text });
};

const sendPasswordResetOtpEmail = async ({ to, otp, name }) => {
    const { html, text } = otpEmail({
        heading: 'Reset your password',
        intro: 'We received a request to reset your password. Enter this code in the app to choose a new one.',
        otp,
        name,
        footerNote: "If you didn't ask to reset your password, you can ignore this email. Your password won't change.",
    });
    await sendEmail({ to, subject: `${otp} is your ${BRAND} password reset code`, html, text });
};

module.exports = { sendEmail, sendVerificationOtpEmail, sendPasswordResetOtpEmail };
