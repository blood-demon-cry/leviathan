import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Login Google lewat domain sendiri (proxy ke Firebase)
  async rewrites() {
    const id = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
    if (!id) return [];
    return [
      { source: '/__/auth/:path*', destination: `https://${id}.firebaseapp.com/__/auth/:path*` },
      { source: '/__/firebase/:path*', destination: `https://${id}.firebaseapp.com/__/firebase/:path*` },
    ];
  },
  images: {
    unoptimized: true,
  },
};

export default nextConfig;