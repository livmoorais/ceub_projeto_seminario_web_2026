import { readFileSync } from "node:fs";
import { CATEGORIAS, CONDICOES } from "@desapego/core/anuncio";
import { validarTaxas, type FaixaPreco, type Taxas } from "@desapego/core/pricing";
import { z } from "zod";

/**
 * ConfiguracaoPort (app/core no UML do UC02): de onde o módulo de anúncios lê a comissão, a taxa do Pix
 * e a tabela de preço sugerido. Quem define esses valores é o admin (Req. 014, módulo 05).
 */
export interface ConfiguracaoPort {
  /** Comissão e taxa do Pix em pontos-base, ou null enquanto o admin não definiu. */
  obterTaxas(): Taxas | null;
  obterFaixaSugerida(categoria: string, condicao: string): FaixaPreco | null;
}

const reais = z.number().positive().refine((v) => Number.isInteger(Math.round(v * 100)));
const percentual = z.number().min(0).max(100).nullable();

const esquemaArquivo = z.object({
  comissaoPercentual: percentual,
  taxaPixPercentual: percentual,
  tabelaPrecoSugerido: z
    .array(
      z
        .object({ categoria: z.enum(CATEGORIAS), condicao: z.enum(CONDICOES), minReais: reais, maxReais: reais })
        .refine((f) => f.minReais <= f.maxReais, "minReais precisa ser menor ou igual a maxReais"),
    )
    .default([]),
});

const paraPb = (percentual: number) => Math.round(percentual * 100);

/**
 * Lê a configuração de um arquivo JSON. Enquanto o painel do admin (Req. 014) não existe, é o admin quem
 * edita este arquivo. Ele é relido a cada consulta, então mudar um valor vale na hora, sem reiniciar.
 * Arquivo ausente, vazio ou inválido = configuração pendente (nada é inventado).
 */
export class ConfiguracaoArquivo implements ConfiguracaoPort {
  constructor(private arquivo: string) {}

  private ler() {
    let bruto: unknown;
    try {
      bruto = JSON.parse(readFileSync(this.arquivo, "utf8"));
    } catch {
      return null;
    }
    const dados = esquemaArquivo.safeParse(bruto);
    if (!dados.success) {
      console.warn(`[api] ${this.arquivo} inválido: ${dados.error.issues.map((i) => i.message).join("; ")}`);
      return null;
    }
    return dados.data;
  }

  obterTaxas(): Taxas | null {
    const c = this.ler();
    if (!c || c.comissaoPercentual === null || c.taxaPixPercentual === null) return null;
    const taxas = { comissaoPb: paraPb(c.comissaoPercentual), taxaPixPb: paraPb(c.taxaPixPercentual) };
    return validarTaxas(taxas) ? null : taxas;
  }

  obterFaixaSugerida(categoria: string, condicao: string): FaixaPreco | null {
    const faixa = this.ler()?.tabelaPrecoSugerido.find((f) => f.categoria === categoria && f.condicao === condicao);
    return faixa ? { minCentavos: Math.round(faixa.minReais * 100), maxCentavos: Math.round(faixa.maxReais * 100) } : null;
  }
}
