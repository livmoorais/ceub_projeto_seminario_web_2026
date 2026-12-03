import { CalculadoraPreco, formatarPercentual, validarPreco, type Taxas } from "@desapego/core/pricing";
import { formatarPreco } from "@/lib/format";

/**
 * Simulador de ganho (Req. 005): preço, comissão, taxa do Pix e valor líquido, recalculados a cada tecla
 * pela mesma função que o backend usa (@desapego/core/pricing).
 */
export function SimuladorGanho({ precoCentavos, taxas, carregando = false }: { precoCentavos: number | null; taxas: Taxas | null; carregando?: boolean }) {
  if (carregando) {
    return <p className="rounded-[1.25rem] border-2 border-roxo/30 p-5 text-sm text-roxo-soft">carregando o simulador…</p>;
  }

  if (!taxas) {
    return (
      <div role="note" className="rounded-[1.25rem] border-2 border-dashed border-roxo/50 p-5 text-sm">
        <p className="font-semibold">o simulador ainda não está disponível</p>
        <p className="mt-1 text-roxo-soft">
          a comissão da plataforma e a taxa do Pix ainda não foram definidas pelo admin. sem elas não dá para
          calcular quanto você recebe, e a publicação fica bloqueada até lá.
        </p>
      </div>
    );
  }

  const valido = precoCentavos !== null && validarPreco(precoCentavos) === null;
  const s = valido ? CalculadoraPreco.calcular(precoCentavos, taxas) : null;
  const valor = (centavos: number | undefined) => (centavos === undefined ? "—" : formatarPreco(centavos));

  return (
    <section aria-labelledby="simulador-titulo" className="rounded-[1.25rem] border-2 border-roxo bg-lilas-100 p-5">
      <h3 id="simulador-titulo" className="text-sm font-bold">
        quanto você recebe
      </h3>
      <dl aria-live="polite" className="mt-3 space-y-1.5 text-sm tabular-nums">
        <div className="flex justify-between gap-3">
          <dt>preço da peça</dt>
          <dd>{valor(s?.precoCentavos)}</dd>
        </div>
        <div className="flex justify-between gap-3 text-roxo-soft">
          <dt>comissão da plataforma ({formatarPercentual(taxas.comissaoPb)})</dt>
          <dd>{s ? `− ${formatarPreco(s.comissaoCentavos)}` : "—"}</dd>
        </div>
        <div className="flex justify-between gap-3 text-roxo-soft">
          <dt>taxa do Pix ({formatarPercentual(taxas.taxaPixPb)})</dt>
          <dd>{s ? `− ${formatarPreco(s.taxaPixCentavos)}` : "—"}</dd>
        </div>
        <div className="flex items-baseline justify-between gap-3 border-t-2 border-roxo/20 pt-2">
          <dt className="font-semibold">você recebe</dt>
          <dd className="font-display text-2xl font-semibold text-violeta">{valor(s?.liquidoCentavos)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-xs text-roxo-soft">
        o valor cai na sua carteira depois que quem comprou confirmar o recebimento.
      </p>
    </section>
  );
}
