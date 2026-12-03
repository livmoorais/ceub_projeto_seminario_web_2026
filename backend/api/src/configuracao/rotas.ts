import express from "express";
import type { ConfiguracaoPort } from "./configuracao.js";

/** GET /configuracao/simulacao?categoria=&condicao= → parâmetros do simulador de ganho (Req. 005). */
export function rotasConfiguracao(configuracao: ConfiguracaoPort) {
  const rotas = express.Router();
  rotas.get("/simulacao", (req, res) => {
    const categoria = typeof req.query.categoria === "string" ? req.query.categoria : "";
    const condicao = typeof req.query.condicao === "string" ? req.query.condicao : "";
    res.json({
      taxas: configuracao.obterTaxas(),
      faixa: categoria && condicao ? configuracao.obterFaixaSugerida(categoria, condicao) : null,
    });
  });
  return rotas;
}
