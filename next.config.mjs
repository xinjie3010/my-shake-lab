import { PHASE_DEVELOPMENT_SERVER } from 'next/constants.js';

/** @type {(phase: string) => import('next').NextConfig} */
const nextConfig = (phase) => {
  // Keep `next dev` (.next) isolated from local `next build` (.next-prod)
  // so running a production build locally never overwrites an active dev server's chunks.
  // On Vercel (process.env.VERCEL), keep the standard `.next` directory.
  const isDevServer = phase === PHASE_DEVELOPMENT_SERVER;
  const distDir = !isDevServer && !process.env.VERCEL ? '.next-prod' : '.next';

  return {
    distDir,
    reactStrictMode: true,
    images: {
      unoptimized: true,
      remotePatterns: [
        {
          protocol: 'https',
          hostname: '**.supabase.co',
        },
      ],
    },
  };
};

export default nextConfig;
