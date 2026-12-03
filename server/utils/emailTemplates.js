/**
 * Branded Kaam Hub Connect emails. Inline styles and table layout so they render the same
 * in Gmail, Outlook and Apple Mail (light and dark).
 */
const BRAND = 'Kaam Hub Connect';
const BRAND_COLOR = '#1E63A9';

const escapeHtml = (v) =>
    String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

/**
 * One-time code email.
 * @param {{ heading: string, intro: string, otp: string, minutes?: number, name?: string, footerNote?: string }} opts
 */
function otpEmail({ heading, intro, otp, minutes = 10, name, footerNote }) {
    const greeting = name ? `Hi ${escapeHtml(name.split(' ')[0])},` : 'Hi,';
    const digits = String(otp)
        .split('')
        .map(
            (d) =>
                `<td style="width:44px;height:56px;background:#F1F5FA;border:1px solid #DFE5EC;border-radius:10px;text-align:center;font-family:Arial,Helvetica,sans-serif;font-size:28px;font-weight:700;color:#13202F;">${escapeHtml(d)}</td>`
        )
        .join('<td style="width:8px;"></td>');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(heading)}</title>
</head>
<body style="margin:0;padding:0;background:#F5F7FA;">
<div style="display:none;max-height:0;overflow:hidden;">Your ${BRAND} code is ${escapeHtml(otp)}</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F5F7FA;padding:24px 12px;">
<tr><td align="center">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background:#FFFFFF;border-radius:16px;overflow:hidden;border:1px solid #DFE5EC;">
    <tr><td style="background:${BRAND_COLOR};padding:20px 28px;">
      <span style="font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:800;color:#FFFFFF;letter-spacing:-0.2px;">${BRAND}</span>
    </td></tr>
    <tr><td style="padding:28px 28px 8px;font-family:Arial,Helvetica,sans-serif;color:#13202F;">
      <h1 style="margin:0 0 12px;font-size:22px;line-height:28px;">${escapeHtml(heading)}</h1>
      <p style="margin:0 0 6px;font-size:15px;line-height:22px;">${greeting}</p>
      <p style="margin:0 0 20px;font-size:15px;line-height:22px;color:#3A4756;">${escapeHtml(intro)}</p>
    </td></tr>
    <tr><td align="center" style="padding:0 28px;">
      <table role="presentation" cellspacing="0" cellpadding="0"><tr>${digits}</tr></table>
    </td></tr>
    <tr><td style="padding:20px 28px 28px;font-family:Arial,Helvetica,sans-serif;color:#5A6878;font-size:13px;line-height:20px;">
      <p style="margin:0 0 8px;">This code expires in <strong style="color:#13202F;">${minutes} minutes</strong>. Never share it with anyone, including people who say they work for ${BRAND}.</p>
      <p style="margin:0;">${escapeHtml(footerNote || "If you didn't ask for this code, you can ignore this email.")}</p>
    </td></tr>
    <tr><td style="padding:16px 28px;border-top:1px solid #EDF1F6;font-family:Arial,Helvetica,sans-serif;color:#8A96A5;font-size:12px;line-height:18px;">
      ${BRAND} · Find work and hire local talent<br>This is an automated message, please don't reply.
    </td></tr>
  </table>
</td></tr>
</table>
</body>
</html>`;

    const text = `${greeting}

${intro}

Your ${BRAND} code: ${otp}

It expires in ${minutes} minutes. Never share it with anyone.
${footerNote || "If you didn't ask for this code, you can ignore this email."}

— ${BRAND}`;

    return { html, text };
}

module.exports = { otpEmail, BRAND };
