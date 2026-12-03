import cookieParser from "cookie-parser";
import express, { type NextFunction, type Request, type Response } from "express";
import helmet from "helmet";
import { ArmazenamentoLocal } from "./anuncios/armazenamento.js";
import { repositorioAnuncios } from "./anuncios/repositorio.js";
import { rotasAnuncios, rotasUploads } from "./anuncios/rotas.js";
import type { Banco } from "./banco.js";
import type { Config } from "./config.js";
import { ConfiguracaoArquivo, type ConfiguracaoPort } from "./configuracao/configuracao.js";
import { rotasConfiguracao } from "./configuracao/rotas.js";
import { contasSemChavePixAinda, type ContasPort } from "./contas/porta.js";
import { rotasContas } from "./contas/rotas.js";

/** Portas que os testes podem trocar (no sistema final: S3, painel do admin, chave Pix do Req. 002). */
export interface Dependencias {
  configuracao?: ConfiguracaoPort;
  contas?: ContasPort;
  armazenamento?: ArmazenamentoLocal;
}

/**
 * API do desaPego em desenvolvimento: um monolito modular (ADR-001), com um módulo por pasta.
 * /auth (contas, Req. 001), /anuncios e /uploads (anúncios, Req. 004), /configuracao (simulador, Req. 005).
 */
export function criarApp(banco: Banco, config: Config, agora: () => number = Date.now, deps: Dependencias = {}) {
  const configuracao = deps.configuracao ?? new ConfiguracaoArquivo(config.arquivoConfiguracao);
  const armazenamento = deps.armazenamento ?? new ArmazenamentoLocal(config.pastaFotos, config.prefixoFotos, config.jwtSegredo, agora);
  const repo = repositorioAnuncios(banco.db);

  const app = express();
  app.disable("x-powered-by");
  // o frontend (Next.js, na mesma máquina) repassa as chamadas: o IP real vem do X-Forwarded-For
  app.set("trust proxy", "loopback");
  app.use(helmet());
  app.use(express.json({ limit: "10kb" }));
  app.use(cookieParser());

  app.use("/auth", rotasContas(banco, config, agora));
  app.use("/configuracao", rotasConfiguracao(configuracao));
  app.use("/anuncios", rotasAnuncios({ banco, config, repo, armazenamento, configuracao, contas: deps.contas ?? contasSemChavePixAinda }));
  app.use("/uploads", rotasUploads(repo, armazenamento, config));

  app.use((_req, res) => {
    res.status(404).json({ erro: "rota não encontrada." });
  });
  app.use((erro: unknown, _req: Request, res: Response, _next: NextFunction) => {
    // JSON malformado vira 400; corpo grande demais, 413; o resto é 500 sem expor detalhes internos
    const tipo = (erro as { type?: string }).type;
    if (tipo === "entity.parse.failed") return res.status(400).json({ erro: "JSON inválido." });
    if (tipo === "entity.too.large") return res.status(413).json({ erro: "envio grande demais." });
    console.error("[api]", erro);
    res.status(500).json({ erro: "erro interno. tente de novo." });
  });
  return app;
}
