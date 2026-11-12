/** @type {import('next').NextConfig} */
const nextConfig = {
  turbopack: {
    root: import.meta.dirname,
  },
  outputFileTracingIncludes: {
    '/**': ['./app/og/fonts/**'],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
      {
        protocol: 'https',
        hostname: 'api.dicebear.com',
      },
    ],
  },
  experimental: {
    optimizePackageImports: [
      'react-hot-toast',
      'qrcode.react',
      '@supabase/ssr',
      '@supabase/supabase-js',
    ],
    staleTimes: {
      dynamic: 30, // Cache dynamic pages for 30 seconds
      static: 180, // Cache static pages for 3 minutes
    },
    inlineCss: true,
  },
  compiler: {
    removeConsole: false,
  },
  reactStrictMode: true,
}

export default nextConfig
