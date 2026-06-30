/** @type {import('next').NextConfig} */
const nextConfig = {
  // Server-side rendering enabled for API routes and database connections
  // output: 'export', // REMOVED - incompatible with API routes

  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: "https",
        hostname: "images.unsplash.com",
      },
      {
        protocol: "https",
        hostname: "plus.unsplash.com",
      },
    ],
  },

  reactStrictMode: true,

  // Keep native/server-only packages out of the Turbopack bundle. Tracing `pg`
  // (and friends) into `.next` is what triggers the Windows "failed to create
  // junction point ... The file exists (os error 80)" panic.
  serverExternalPackages: ['pg', 'pg-native', 'bcrypt', 'nodemailer', 'twilio'],
};

module.exports = nextConfig;
