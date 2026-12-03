"use client";

import { podeSerAlterado } from "@desapego/core/anuncio";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { FormularioAnuncio } from "@/components/anuncios/FormularioAnuncio";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { buscarMeuAnuncio, editarAnuncio, type Anuncio } from "@/lib/api/anuncios";
import { ROUTES } from "@/lib/routes";
import { useSessaoObrigatoria } from "@/lib/useSessaoObrigatoria";

/** Editar anúncio (Req. 004). A API recusa se a peça estiver reservada ou vendida ou for de outra pessoa. */
export default function EditarAnuncioPage() {
  const router = useRouter();
  const { id } = useParams<{ id: string }>();
  const { sessao } = useSessaoObrigatoria();
  const [anuncio, setAnuncio] = useState<Anuncio | null>(null);
  const [erro, setErro] = useState("");

  useEffect(() => {
    if (!sessao) return;
    buscarMeuAnuncio(id)
      .then(setAnuncio)
      .catch((falha) => setErro(falha instanceof Error ? falha.message : "não deu para abrir o anúncio."));
  }, [sessao, id]);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
      <Link href={ROUTES.meusAnuncios} className="text-sm text-roxo-soft underline-offset-4 hover:text-violeta hover:underline">
        voltar para meus anúncios
      </Link>
      <div className="mt-4">
        <SectionHeading>editar anúncio</SectionHeading>
      </div>
      <div className="mt-10">
        {erro ? (
          <p role="alert" className="text-magenta">
            {erro}
          </p>
        ) : !anuncio ? (
          <p role="status" className="text-roxo-soft">
            carregando…
          </p>
        ) : !podeSerAlterado(anuncio.status) ? (
          <p className="rounded-2xl border-2 border-roxo bg-lilas-100 p-4">
            esta peça está {anuncio.status === "vendido" ? "vendida" : "reservada num pedido"} e não pode ser editada.
          </p>
        ) : (
          <FormularioAnuncio
            inicial={anuncio}
            textoBotao="salvar alterações"
            textoEnviando="salvando…"
            aoSalvar={async (dados) => {
              await editarAnuncio(anuncio.id, dados);
              router.push(`${ROUTES.meusAnuncios}?aviso=editado`);
            }}
          />
        )}
      </div>
    </div>
  );
}
