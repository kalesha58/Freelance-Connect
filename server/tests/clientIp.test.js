const { clientIp, rateLimitKey } = require('../utils/clientIp');

const req = (headers = {}, ip = '10.0.0.1') => ({ headers, ip });

describe('clientIp / rateLimitKey', () => {
    const old = process.env.WEB_PROXY_SECRET;
    beforeEach(() => { process.env.WEB_PROXY_SECRET = 'test-secret-123'; });
    afterAll(() => { process.env.WEB_PROXY_SECRET = old; });

    it('uses the forwarded visitor IP when the website sends the right secret', () => {
        const r = req({ 'x-web-proxy-key': 'test-secret-123', 'x-web-client-ip': '203.0.113.7' });
        expect(clientIp(r)).toBe('203.0.113.7');
        expect(rateLimitKey(r)).toBe('web:203.0.113.7');
    });

    it('ignores the forwarded IP with a wrong or missing secret', () => {
        const r = req({ 'x-web-proxy-key': 'nope', 'x-web-client-ip': '203.0.113.7' });
        expect(rateLimitKey(r)).toBe('10.0.0.1');
        expect(rateLimitKey(req({ 'x-web-client-ip': '203.0.113.7' }))).toBe('10.0.0.1');
    });

    it('never trusts the header when no secret is configured', () => {
        delete process.env.WEB_PROXY_SECRET;
        const r = req({ 'x-web-proxy-key': '', 'x-web-client-ip': '203.0.113.7' });
        expect(rateLimitKey(r)).toBe('10.0.0.1');
    });

    it('rejects values that are not IP addresses', () => {
        const r = req({ 'x-web-proxy-key': 'test-secret-123', 'x-web-client-ip': 'evil<script>' });
        expect(rateLimitKey(r)).toBe('10.0.0.1');
    });

    it('keeps the old behaviour for app requests', () => {
        expect(clientIp(req({ 'x-forwarded-for': '198.51.100.2, 10.1.1.1' }))).toBe('198.51.100.2');
        expect(clientIp(req({}))).toBe('10.0.0.1');
    });
});
