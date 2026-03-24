/** @type {import('next').NextConfig} */
const nextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  allowedDevOrigins: ['presentor-demo.eunika.xyz'],
  devIndicators: {
    position: 'bottom-left',
  },
  eslint: {
    ignoreDuringBuilds: true,
  },
};

export default nextConfig;
