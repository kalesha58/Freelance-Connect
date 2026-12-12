const crypto = require('crypto');

/**
 * The website (website/ folder) calls this API from its own server, so every web visitor
 * would otherwise look like the same IP address and share one rate limit.
 * The website forwards the visitor's IP in X-Web-Client-Ip, together with the shared
 * secret WEB_PROXY_SECRET in X-Web-Proxy-Key. The forwarded IP is only trusted when the
 * secret matches, so nobody else can pick their own rate-limit key.
 */
function isTrustedWebProxy(req) {
    const secret = process.env.WEB_PROXY_SECRET || '';
    const sent = req.headers['x-web-proxy-key'];
    if (!secret || typeof sent !== 'string' || !sent) return false;
    const a = Buffer.from(sent);
    const b = Buffer.from(secret);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
}

function cleanIp(value) {
    const ip = typeof value === 'string' ? value.split(',')[0].trim() : '';
    // IPv4, IPv6 and IPv4-mapped IPv6 only; anything else is ignored
    return /^[0-9a-fA-F:.]{2,45}$/.test(ip) ? ip : '';
}

/** Best guess at the end user's IP address, for rate limits and signup abuse checks. */
function clientIp(req) {
    if (isTrustedWebProxy(req)) {
        const forwarded = cleanIp(req.headers['x-web-client-ip']);
        if (forwarded) return forwarded;
    }
    return cleanIp(req.headers['x-forwarded-for']) || req.ip || '';
}

/** Rate-limit key: the real visitor IP for website requests, otherwise the usual request IP. */
function rateLimitKey(req) {
    if (isTrustedWebProxy(req)) {
        const forwarded = cleanIp(req.headers['x-web-client-ip']);
        if (forwarded) return `web:${forwarded}`;
    }
    return req.ip || '';
}

module.exports = { clientIp, rateLimitKey, isTrustedWebProxy };
