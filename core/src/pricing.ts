/**
 * CalculadoraPreco (Req. 005, ADR-002): a mesma função calcula o simulador no navegador e o valor
 * oficial no backend, então o valor que o vendedor vê é o valor que ele recebe.
 *
 * Os percentuais (comissão e taxa do Pix) NÃO são definidos aqui: vêm da configuração da plataforma,
 * definida pelo admin (ConfiguracaoPort). Eles chegam em pontos-base, para não usar números quebrados:
 * 1 ponto-base = 0,01%; 10.000 pontos-base = 100%.
 */
export type PontosBase = number;

export interface Taxas {
  comissaoPb: PontosBase;
  taxaPixPb: PontosBase;
}

export interface Simulacao {
  precoCentavos: number;
  comissaoCentavos: number;
  taxaPixCentavos: number;
  liquidoCentavos: number;
}

export interface FaixaPreco {
  minCentavos: number;
  maxCentavos: number;
}

const CEM_POR_CENTO = 10_000;

/** Mensagem de erro do preço, ou null se ele é válido (centavos inteiros e maior que zero). */
export function validarPreco(precoCentavos: unknown): string | null {
  if (typeof precoCentavos !== "number" || !Number.isInteger(precoCentavos)) return "o preço precisa estar em centavos inteiros.";
  if (precoCentavos <= 0) return "o preço precisa ser maior que zero.";
  if (!Number.isSafeInteger(precoCentavos * CEM_POR_CENTO)) return "o preço é alto demais.";
  return null;
}

/** Mensagem de erro das taxas, ou null se são válidas (inteiros de 0% a 100%, somando no máximo 100%). */
export function validarTaxas(taxas: Taxas): string | null {
  const valores = [taxas.comissaoPb, taxas.taxaPixPb];
  if (!valores.every((v) => Number.isInteger(v) && v >= 0 && v <= CEM_POR_CENTO)) {
    return "comissão e taxa do Pix precisam ser percentuais entre 0% e 100%.";
  }
  if (taxas.comissaoPb + taxas.taxaPixPb > CEM_POR_CENTO) return "comissão e taxa do Pix somadas passam de 100%.";
  return null;
}

/** Parcela de um percentual sobre o preço, arredondada para o centavo mais próximo (meio centavo sobe). */
function parcela(precoCentavos: number, pb: PontosBase): number {
  return Math.floor((precoCentavos * pb + CEM_POR_CENTO / 2) / CEM_POR_CENTO);
}

export const CalculadoraPreco = {
  /**
   * Divide o preço em comissão, taxa do Pix e valor líquido do vendedor, tudo em centavos inteiros.
   * O líquido é o que sobra (preço − comissão − taxa), então as três partes sempre somam o preço exato.
   */
  calcular(precoCentavos: number, taxas: Taxas): Simulacao {
    const erroPreco = validarPreco(precoCentavos);
    if (erroPreco) throw new RangeError(erroPreco);
    const erroTaxas = validarTaxas(taxas);
    if (erroTaxas) throw new RangeError(erroTaxas);

    const comissaoCentavos = parcela(precoCentavos, taxas.comissaoPb);
    const taxaPixCentavos = parcela(precoCentavos, taxas.taxaPixPb);
    return {
      precoCentavos,
      comissaoCentavos,
      taxaPixCentavos,
      liquidoCentavos: precoCentavos - comissaoCentavos - taxaPixCentavos,
    };
  },
};

/** Formata pontos-base como percentual brasileiro (ex.: 1250 → "12,5%"). */
export function formatarPercentual(pb: PontosBase): string {
  return `${(pb / 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;
}
