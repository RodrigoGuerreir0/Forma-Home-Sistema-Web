/** @type {import('next').NextConfig} */
const nextConfig = {
  // Tudo que for /api/... vai para a API NestJS (porta 3001)
  async rewrites() {
    return [{ source: "/api/:path*", destination: "http://127.0.0.1:3001/api/:path*" }];
  },
  experimental: {
    proxyTimeout: 300000,
  },
  devIndicators: false,
};

export default nextConfig;
