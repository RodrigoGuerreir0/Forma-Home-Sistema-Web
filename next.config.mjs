/** @type {import('next').NextConfig} */
const nextConfig = {
  // Tudo que for /api/... vai para a API NestJS (porta 3001)
  async rewrites() {
    // no servidor, defina API_URL (ex.: https://api.seudominio.com.br) — precisa estar disponível na hora do build
    const api = (process.env.API_URL || "http://127.0.0.1:3001").replace(/\/+$/, "");
    return [{ source: "/api/:path*", destination: `${api}/api/:path*` }];
  },
  experimental: {
    proxyTimeout: 300000,
  },
  devIndicators: false,
};

export default nextConfig;
