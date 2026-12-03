import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // o indicador do modo dev fica à direita para não cobrir a barra de acessibilidade
  devIndicators: { position: "bottom-right" },
  // regras compartilhadas com o backend (cálculo do simulador, regras do anúncio), em TypeScript
  transpilePackages: ["@desapego/core"],
  // as chamadas passam por /api na mesma origem: assim o refresh token da API fica num cookie
  // httpOnly "first-party" e o navegador não bloqueia a chamada por CORS
  async rewrites() {
    const catalogo = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:3001";
    const api = process.env.DESAPEGO_API_URL ?? "http://localhost:3002";
    return [
      ...["auth", "anuncios", "uploads", "configuracao"].map((modulo) => ({
        source: `/api/${modulo}/:caminho*`,
        destination: `${api}/${modulo}/:caminho*`,
      })),
      { source: "/api/:caminho*", destination: `${catalogo}/:caminho*` },
    ];
  },
  images: {
    remotePatterns: [
      // fotos temporárias de demonstração (Unsplash); sai quando as fotos vierem do S3/CDN
      { protocol: "https", hostname: "images.unsplash.com" },
    ],
  },
};

export default nextConfig;
