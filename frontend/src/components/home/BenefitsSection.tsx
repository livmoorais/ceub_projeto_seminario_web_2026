import { SectionHeading } from "@/components/ui/SectionHeading";

type Beneficio = {
  titulo: string;
  texto: string;
  estilo: string;
};

// Só fatos de como a plataforma funciona (reserva: Req. 010; saldo liberado após o recebimento: Req. 014).
const BENEFICIOS: Beneficio[] = [
  {
    titulo: "o que está parado vira dinheiro",
    texto: "você anuncia, vende e recebe via Pix. antes de publicar, o simulador mostra quanto fica pra você.",
    estilo: "bg-rosa text-roxo",
  },
  {
    titulo: "cada peça é única",
    texto: "não tem estoque repetido. quando alguém coloca a peça na sacola, ela fica reservada por 15 minutos.",
    estilo: "bg-lilas text-roxo",
  },
  {
    titulo: "pagamento pela plataforma",
    texto: "quem compra paga via Pix para o desaPego, e quem vende só recebe depois que a peça chega.",
    estilo: "bg-pervinca text-roxo",
  },
  {
    titulo: "de pessoa para pessoa",
    texto: "as peças vêm do armário de gente de várias cidades. a mesma conta compra e vende.",
    estilo: "bg-nevoa-200 text-roxo",
  },
];

export function BenefitsSection() {
  return (
    <section aria-labelledby="beneficios-titulo" className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <SectionHeading id="beneficios-titulo" eyebrow="por que desaPego" className="max-w-3xl">
          comprar e vender <span className="text-violeta italic">sem complicação</span>
        </SectionHeading>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:gap-5">
          {BENEFICIOS.map(({ titulo, texto, estilo }) => (
            <li key={titulo} className={`rounded-[2rem] border-2 border-roxo p-6 lg:p-8 ${estilo}`}>
              <h3 className="max-w-[22rem] font-display text-[1.65rem] leading-[1.05] font-medium tracking-tight lg:text-3xl">
                {titulo}
              </h3>
              <p className="mt-3 max-w-md text-[0.95rem] leading-relaxed">{texto}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
