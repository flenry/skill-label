import type { NextConfig } from 'next';

const config: NextConfig = {
  output: 'standalone',
  // `same-origin`, not `no-referrer`: with no-referrer browsers post forms with `Origin: null`, which Next.js
  // rejects as CSRF, so the form would fail without JavaScript.
  async headers() {
    return [{ source: '/:path*', headers: [{ key: 'Referrer-Policy', value: 'same-origin' }, { key: 'X-Content-Type-Options', value: 'nosniff' }] }];
  },
};

export default config;
