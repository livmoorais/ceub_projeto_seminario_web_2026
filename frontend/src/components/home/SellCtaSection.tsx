import Image from "next/image";
import { ButtonLink } from "@/components/ui/Button";
import { IconCamera, IconPix, IconSparkle, IconTag } from "@/components/ui/icons";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { Sticker, Tape } from "@/components/ui/Sticker";
import { IMAGENS_HOME } from "@/data/demo/imagens";
import { ROUTES } from "@/lib/routes";

const PASSOS = [
  {
    Icon: IconCamera,
    titulo: "fotografa sua peça",
    texto: "de 1 a 5 fotos, de preferência com luz natural. mostra os detalhes e, se tiver, os defeitos também.",
  },
  {
    Icon: IconTag,
    titulo: "cadastra o anúncio",
    texto: "tamanho, marca, condição e preço. o simulador mostra na hora quanto fica pra você.",
  },
  {
    Icon: IconPix,
    titulo: "recebe quando vender",
    texto: "a compra é paga via Pix. o valor fica na sua carteira e é liberado quando quem comprou confirma que recebeu.",
  },
];

export function SellCtaSection() {
  return (
    <section
      id="como-funciona"
      aria-labelledby="desapega-titulo"
      className="relative scroll-mt-28 overflow-hidden bg-roxo py-20 text-nevoa lg:py-28"
    >
      <div
        aria-hidden="true"
        className="absolute -top-40 -right-40 size-[28rem] rounded-full bg-violeta/40 blur-3xl"
      />
      <div className="relative mx-auto grid max-w-7xl gap-16 px-4 sm:px-6 lg:grid-cols-12 lg:items-center lg:gap-10 lg:px-8">
        <div className="lg:col-span-7">
          <SectionHeading id="desapega-titulo" eyebrow="desapega também" tom="nevoa">
            tem peça parada no armário?{" "}
            <span className="text-rosa italic">vira dinheiro.</span>
          </SectionHeading>
          <p className="mt-6 max-w-xl text-lg leading-relaxed text-nevoa/80">
            você vê quanto vai receber antes de publicar. a plataforma cuida da reserva e da cobrança; você separa
            e envia a peça.
          </p>

          <ol className="mt-10 grid gap-4 sm:grid-cols-3 lg:gap-5">
            {PASSOS.map(({ Icon, titulo, texto }, i) => (
              <li
                key={titulo}
                className="group relative rounded-[1.5rem] border-2 border-nevoa/25 bg-roxo-900/40 p-5 transition-colors hover:border-rosa"
              >
                <div className="flex items-center justify-between">
                  <span className="grid size-12 place-items-center rounded-full bg-rosa text-roxo transition-transform duration-300 group-hover:-rotate-12">
                    <Icon size={22} />
                  </span>
                  <span
                    aria-hidden="true"
                    className="font-display text-5xl leading-none font-semibold text-transparent italic [-webkit-text-stroke:1.5px_var(--color-rosa)]"
                  >
                    0{i + 1}
                  </span>
                </div>
                <h3 className="mt-5 font-display text-2xl leading-tight font-medium">
                  <span className="sr-only">Passo {i + 1}: </span>
                  {titulo}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-nevoa/75">{texto}</p>
              </li>
            ))}
          </ol>

          <div className="mt-10 flex flex-wrap items-center gap-5">
            <ButtonLink href={ROUTES.anunciar} variant="rosaSobreEscuro" size="lg">
              quero desapegar
            </ButtonLink>
          </div>
        </div>

        <div className="relative mx-auto w-full max-w-sm lg:col-span-5 lg:max-w-none">
          <div className="relative mx-auto w-[85%] rotate-[-3deg]">
            <Tape className="-top-3 left-1/2 -translate-x-1/2 rotate-2" />
            <div className="shape-arch relative aspect-[3/4] overflow-hidden border-2 border-nevoa shadow-[10px_10px_0_0_var(--color-rosa)]">
              <Image
                src={IMAGENS_HOME.arara.src}
                alt={IMAGENS_HOME.arara.alt}
                fill
                sizes="(min-width: 1024px) 34vw, 80vw"
                className="object-cover"
              />
            </div>
          </div>
          <Sticker tone="pervinca" rotate={7} className="absolute -right-1 bottom-[12%] sm:-right-3">
            <IconSparkle size={14} /> vendeu, recebeu!
          </Sticker>
        </div>
      </div>
    </section>
  );
}
