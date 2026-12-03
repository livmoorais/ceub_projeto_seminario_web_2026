import { randomBytes } from "node:crypto";

export interface Config {
  porta: number;
  /** Arquivo do SQLite, ou ":memory:" nos testes. */
  arquivoBanco: string;
  jwtSegredo: Uint8Array;
  acessoMinutos: number;
  refreshDias: number;
  cookieNome: string;
  /** Caminho visto pelo navegador: o frontend repassa /api/auth/* para este serviço. */
  cookiePath: string;
  cookieSeguro: boolean;
  /** Pasta onde as fotos dos anúncios são gravadas (no sistema final, o S3). */
  pastaFotos: string;
  /** Endereço público das fotos, visto pelo navegador (o frontend repassa /api/uploads para cá). */
  prefixoFotos: string;
  /** Limite de tamanho de cada foto. */
  fotoMaxBytes: number;
  /** Arquivo da configuração da plataforma (comissão, taxa do Pix e tabela de preço sugerido). */
  arquivoConfiguracao: string;
}

export function lerConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const producao = env.NODE_ENV === "production";
  let segredo = env.JWT_SECRET;
  if (!segredo || segredo.length < 32) {
    if (producao) throw new Error("JWT_SECRET precisa ter pelo menos 32 caracteres em produção.");
    // em desenvolvimento, gera um segredo a cada início (as sessões caem ao reiniciar)
    segredo = randomBytes(48).toString("base64url");
    console.warn("[api] JWT_SECRET não definido: usando um segredo temporário de desenvolvimento.");
  }
  return {
    porta: Number(env.PORTA_API ?? 3002),
    arquivoBanco: env.ARQUIVO_BANCO ?? "api/dados/desapego.sqlite",
    jwtSegredo: new TextEncoder().encode(segredo),
    acessoMinutos: 15,
    refreshDias: 30,
    cookieNome: "desapego_refresh",
    cookiePath: env.COOKIE_PATH ?? "/api/auth",
    cookieSeguro: producao,
    pastaFotos: env.PASTA_FOTOS ?? "api/dados/fotos",
    prefixoFotos: env.PREFIXO_FOTOS ?? "/api/uploads",
    fotoMaxBytes: Number(env.FOTO_MAX_MB ?? 5) * 1024 * 1024,
    arquivoConfiguracao: env.ARQUIVO_CONFIGURACAO ?? "api/configuracao.json",
  };
}
