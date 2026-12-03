import { describe, expect, it } from "vitest";
import { CalculadoraPreco, formatarPercentual, validarPreco, validarTaxas } from "./pricing";

// percentuais de TESTE, escolhidos para exercitar arredondamento; não são os valores da plataforma
const TAXAS = { comissaoPb: 1250, taxaPixPb: 99 }; // 12,5% e 0,99%

describe("CalculadoraPreco.calcular", () => {
  it("divide o preço em comissão, taxa do Pix e líquido", () => {
    expect(CalculadoraPreco.calcular(10_000, TAXAS)).toEqual({
      precoCentavos: 10_000,
      comissaoCentavos: 1_250,
      taxaPixCentavos: 99,
      liquidoCentavos: 8_651,
    });
  });

  it("arredonda cada parcela para o centavo mais próximo (meio centavo sobe)", () => {
    // 12,5% de 1 centavo = 0,125 → 0; 12,5% de 4 centavos = 0,5 → 1
    expect(CalculadoraPreco.calcular(1, TAXAS).comissaoCentavos).toBe(0);
    expect(CalculadoraPreco.calcular(4, TAXAS).comissaoCentavos).toBe(1);
  });

  it("nunca tem diferença de centavos: as três partes somam o preço exato", () => {
    const percentuais = [0, 1, 99, 333, 1250, 1999, 3333, 5000, 9999];
    for (let preco = 1; preco <= 5_000; preco += 7) {
      for (const comissaoPb of percentuais) {
        for (const taxaPixPb of [0, 49, 99, 150]) {
          if (comissaoPb + taxaPixPb > 10_000) continue;
          const s = CalculadoraPreco.calcular(preco, { comissaoPb, taxaPixPb });
          expect(s.comissaoCentavos + s.taxaPixCentavos + s.liquidoCentavos).toBe(preco);
          expect(Number.isInteger(s.liquidoCentavos) && s.liquidoCentavos >= 0).toBe(true);
        }
      }
    }
  });

  it("recusa preço zero, negativo e quebrado", () => {
    expect(() => CalculadoraPreco.calcular(0, TAXAS)).toThrow("maior que zero");
    expect(() => CalculadoraPreco.calcular(-100, TAXAS)).toThrow("maior que zero");
    expect(() => CalculadoraPreco.calcular(10.5, TAXAS)).toThrow("centavos inteiros");
    expect(validarPreco(Number.MAX_SAFE_INTEGER)).toMatch(/alto demais/);
  });

  it("recusa taxas inválidas ou que somam mais de 100%", () => {
    expect(validarTaxas({ comissaoPb: -1, taxaPixPb: 0 })).toMatch(/entre 0% e 100%/);
    expect(validarTaxas({ comissaoPb: 9_000, taxaPixPb: 1_500 })).toMatch(/passam de 100%/);
    expect(validarTaxas({ comissaoPb: 12.5, taxaPixPb: 0 })).toMatch(/entre 0% e 100%/);
  });

  it("formata percentuais no padrão brasileiro", () => {
    expect(formatarPercentual(1250)).toBe("12,5%");
    expect(formatarPercentual(99)).toBe("0,99%");
  });
});
