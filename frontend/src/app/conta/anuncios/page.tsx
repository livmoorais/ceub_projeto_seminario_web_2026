"use client";

import { podePausar, podeReativar, podeSerAlterado } from "@desapego/core/anuncio";
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useCallback, useEffect, useState } from "react";
import { buttonClasses, ButtonLink } from "@/components/ui/Button";
import { ConditionBadge } from "@/components/ui/ConditionBadge";
import { SectionHeading } from "@/components/ui/SectionHeading";
import { excluirAnuncio, listarMeusAnuncios, pausarAnuncio, reativarAnuncio, type Anuncio } from "@/lib/api/anuncios";
import { ROTULO_STATUS } from "@/lib/anuncio-rotulos";
import { formatarPreco } from "@/lib/format";
import { editarAnuncioUrl, ROUTES } from "@/lib/routes";
import { useSessaoObrigatoria } from "@/lib/useSessaoObrigatoria";

const AVISOS: Record<string, string> = { publicado: "anúncio publicado.", editado: "alterações salvas." };

const ESTILO_STATUS: Record<Anuncio["status"], string> = {
  disponivel: "bg-lilas text-roxo",
  pausado: "bg-nevoa-200 text-roxo",
  reservado: "bg-pervinca text-roxo",
  vendido: "bg-roxo text-nevoa",
  oculto: "bg-nevoa-200 text-roxo",
};

function ItemAnuncio({ anuncio, aoMudar, aoExcluir }: { anuncio: Anuncio; aoMudar: (a: Anuncio) => void; aoExcluir: (id: string) => void }) {
  const [confirmando, setConfirmando] = useState(false);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState("");
  const alteravel = podeSerAlterado(anuncio.status);

  async function executar(acao: () => Promise<void>) {
    setOcupado(true);
    setErro("");
    try {
      await acao();
    } catch (falha) {
      setErro(falha instanceof Error ? falha.message : "não deu certo. tente de novo.");
    } finally {
      setOcupado(false);
    }
  }

  return (
    <li className="flex flex-col gap-4 rounded-[1.25rem] border-2 border-roxo bg-nevoa p-4 sm:flex-row">
      <div className="relative aspect-square w-full shrink-0 overflow-hidden rounded-xl border-2 border-roxo bg-nevoa-200 sm:w-28">
        {anuncio.fotos[0] ? <Image src={anuncio.fotos[0].url} alt="" fill unoptimized sizes="112px" className="object-cover" /> : null}
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${ESTILO_STATUS[anuncio.status]}`}>{ROTULO_STATUS[anuncio.status]}</span>
          <ConditionBadge condicao={anuncio.condicao} />
        </div>
        <h2 className="mt-2 text-lg font-semibold">{anuncio.titulo}</h2>
        <p className="mt-1 text-sm">
          <span className="font-display text-xl font-semibold text-violeta">{formatarPreco(anuncio.precoCentavos)}</span>
          {anuncio.simulacao ? <span className="text-roxo-soft"> · você recebe {formatarPreco(anuncio.simulacao.liquidoCentavos)}</span> : null}
        </p>
        {!alteravel ? (
          <p className="mt-2 text-sm text-roxo-soft">
            {anuncio.status === "vendido" ? "peça vendida" : "peça reservada num pedido"}: não dá para editar, pausar ou excluir.
          </p>
        ) : null}
        {erro ? (
          <p role="alert" className="mt-2 text-sm font-medium text-magenta">
            {erro}
          </p>
        ) : null}
      </div>

      {alteravel ? (
        <div className="flex flex-wrap items-start gap-2 sm:w-56 sm:flex-col sm:items-stretch">
          {confirmando ? (
            <div role="group" aria-label={`confirmar exclusão de ${anuncio.titulo}`} className="flex w-full flex-col gap-2">
              <p className="text-sm font-semibold">excluir este anúncio?</p>
              <button
                type="button"
                disabled={ocupado}
                onClick={() => executar(async () => {
                  await excluirAnuncio(anuncio.id);
                  aoExcluir(anuncio.id);
                })}
                className={buttonClasses("violeta", "sm")}
              >
                sim, excluir
              </button>
              <button type="button" onClick={() => setConfirmando(false)} className={buttonClasses("nevoa", "sm")} autoFocus>
                cancelar
              </button>
            </div>
          ) : (
            <>
              <Link href={editarAnuncioUrl(anuncio.id)} className={buttonClasses("nevoa", "sm")} aria-label={`editar ${anuncio.titulo}`}>
                editar
              </Link>
              {podePausar(anuncio.status) || podeReativar(anuncio.status) ? (
                <button
                  type="button"
                  disabled={ocupado}
                  onClick={() => executar(async () => aoMudar(await (podePausar(anuncio.status) ? pausarAnuncio : reativarAnuncio)(anuncio.id)))}
                  className={buttonClasses("nevoa", "sm")}
                  aria-label={`${podePausar(anuncio.status) ? "pausar" : "reativar"} ${anuncio.titulo}`}
                >
                  {podePausar(anuncio.status) ? "pausar" : "reativar"}
                </button>
              ) : null}
              <button type="button" onClick={() => setConfirmando(true)} className={buttonClasses("fantasma", "sm", "underline")} aria-label={`excluir ${anuncio.titulo}`}>
                excluir
              </button>
            </>
          )}
        </div>
      ) : null}
    </li>
  );
}

function ListaAnuncios() {
  const { sessao } = useSessaoObrigatoria();
  const aviso = AVISOS[useSearchParams().get("aviso") ?? ""];
  const [anuncios, setAnuncios] = useState<Anuncio[] | null>(null);
  const [erro, setErro] = useState("");
  const [mensagem, setMensagem] = useState("");

  const carregar = useCallback(() => {
    listarMeusAnuncios()
      .then(setAnuncios)
      .catch((falha) => setErro(falha instanceof Error ? falha.message : "não deu para carregar seus anúncios."));
  }, []);

  useEffect(() => {
    if (sessao) carregar();
  }, [sessao, carregar]);

  if (!sessao || (!anuncios && !erro)) {
    return (
      <p role="status" className="py-16 text-center text-roxo-soft">
        carregando…
      </p>
    );
  }

  return (
    <>
      <p role="status" className="sr-only">
        {mensagem}
      </p>
      {aviso ? <p className="mt-6 rounded-2xl border-2 border-roxo bg-lilas-100 px-4 py-3 text-sm font-semibold">{aviso}</p> : null}
      {erro ? (
        <p role="alert" className="mt-6 text-magenta">
          {erro}
        </p>
      ) : anuncios && anuncios.length === 0 ? (
        <div className="mt-10 rounded-[1.5rem] border-2 border-dashed border-roxo/40 p-10 text-center">
          <p className="text-lg">você ainda não anunciou nenhuma peça.</p>
          <ButtonLink href={ROUTES.anunciar} size="lg" variant="violeta" className="mt-6">
            anunciar a primeira
          </ButtonLink>
        </div>
      ) : (
        <ul className="mt-8 space-y-4">
          {anuncios!.map((a) => (
            <ItemAnuncio
              key={a.id}
              anuncio={a}
              aoMudar={(novo) => {
                setAnuncios((lista) => lista!.map((x) => (x.id === novo.id ? novo : x)));
                setMensagem(`${novo.titulo}: ${ROTULO_STATUS[novo.status]}.`);
              }}
              aoExcluir={(id) => {
                setAnuncios((lista) => lista!.filter((x) => x.id !== id));
                setMensagem("anúncio excluído.");
              }}
            />
          ))}
        </ul>
      )}
    </>
  );
}

/** Meus anúncios (Req. 004): o vendedor vê, edita, pausa, reativa e exclui as próprias peças. */
export default function MeusAnunciosPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:py-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <SectionHeading eyebrow="minha conta">meus anúncios</SectionHeading>
        <ButtonLink href={ROUTES.anunciar} variant="violeta">
          anunciar peça
        </ButtonLink>
      </div>
      <Suspense>
        <ListaAnuncios />
      </Suspense>
    </div>
  );
}
