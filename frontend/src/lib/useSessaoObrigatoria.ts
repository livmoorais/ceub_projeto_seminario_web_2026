"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef } from "react";
import { renovarSessao } from "@/lib/api/contas";
import { ROUTES } from "@/lib/routes";
import { useSessao } from "@/lib/sessao";

/**
 * Para páginas que exigem login: sem sessão na memória, tenta recuperar pelo cookie uma única vez;
 * sem cookie válido, manda para o login. `encerrando()` impede nova tentativa depois de sair.
 */
export function useSessaoObrigatoria() {
  const router = useRouter();
  const sessao = useSessao((s) => s.sessao);
  const definir = useSessao((s) => s.definir);
  const jaTentou = useRef(false);

  useEffect(() => {
    if (sessao || jaTentou.current) return;
    jaTentou.current = true;
    renovarSessao()
      .then(definir)
      .catch(() => router.replace(ROUTES.entrar));
  }, [sessao, definir, router]);

  const encerrando = useCallback(() => {
    jaTentou.current = true;
  }, []);

  return { sessao, encerrando };
}
