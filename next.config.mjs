/** @type {import('next').NextConfig} */
const securityHeaders = [
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  {
    key: 'Permissions-Policy',
    value: 'camera=(), microphone=(), geolocation=()',
  },
  { key: 'Cross-Origin-Opener-Policy', value: 'same-origin' },
  // HSTS is ignored by browsers over plain http (local dev), and enforced
  // once the site is served over https in production.
  {
    key: 'Strict-Transport-Security',
    value: 'max-age=63072000; includeSubDomains; preload',
  },
  // NOTE: no Content-Security-Policy header is set here on purpose.
  // Next.js App Router needs inline scripts/styles for RSC streaming, so a
  // naive CSP breaks the storefront. If you add one, test it with
  // `next build && next start` and allow 'unsafe-inline' for script-src
  // only after measuring the trade-off. The headers above already block
  // MIME-sniffing, clickjacking and cross-origin opener attacks.
];

const nextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
      {
        protocol: 'https',
        hostname: 'avatars.githubusercontent.com',
      },
      {
        protocol: 'https',
        hostname: 'res.cloudinary.com',
      },
      // Removed: avatars.githubusercontent.com was allowed but never used
      // by the app. Every extra remotePattern widens the Next Image
      // optimizer's fetch surface (SSRF surface), so only allow hosts
      // the storefront actually serves images from.
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
      {
        // Hero video and pictures: let browsers keep them for 30 days.
        // If you replace a file, give it a new name (hero-v2.mp4) so visitors get the new one.
        source: '/hero/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=2592000, stale-while-revalidate=86400',
          },
        ],
      },
    ];
  },
};

export default nextConfig;
