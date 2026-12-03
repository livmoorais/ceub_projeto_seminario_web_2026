"use client";

import { useRouter } from "next/navigation";
import { FormularioAnuncio } from "@/components/anuncios/FormularioAnuncio";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { publicarAnuncio } from "@/lib/api/anuncios";
import { ROUTES } from "@/lib/routes";
import { useSessaoObrigatoria } from "@/lib/useSessaoObrigatoria";

/** Publicar anúncio (Req. 004) com o simulador de ganho (Req. 005). Exige login. */
export default function AnunciarPage() {
  const router = useRouter();
  const { sessao } = useSessaoObrigatoria();

  if (!sessao) {
    return (
      <p role="status" className="min-h-[60vh] px-4 py-24 text-center text-roxo-soft">
        carregando…
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
      <SectionHeading>anunciar uma peça</SectionHeading>
      <p className="mt-4 max-w-xl text-roxo-soft">
        fotos boas e uma descrição honesta ajudam a peça a sair mais rápido.
      </p>
      <div className="mt-10">
        <FormularioAnuncio
          textoBotao="publicar anúncio"
          textoEnviando="publicando…"
          aoSalvar={async (dados) => {
            await publicarAnuncio(dados);
            router.push(`${ROUTES.meusAnuncios}?aviso=publicado`);
          }}
        />
      </div>
    </div>
  );
}
