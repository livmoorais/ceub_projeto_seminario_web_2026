import { useSessao } from "@/lib/sessao";
import { ApiErro } from "./cliente";
import { renovarSessao } from "./contas";

/** Erro da API com a mensagem pronta do backend ({ erro, campos }). */
export class ErroApiDesapego extends ApiErro {
  constructor(
    status: number,
    caminho: string,
    public mensagem: string,
    public campos: Record<string, string> = {},
  ) {
    super(status, caminho);
    this.message = mensagem;
  }
}

async function token(forcarRenovacao = false): Promise<string> {
  const atual = useSessao.getState().sessao;
  if (atual && !forcarRenovacao) return atual.accessToken;
  const nova = await renovarSessao();
  useSessao.getState().definir(nova);
  return nova.accessToken;
}

/**
 * Chamada autenticada à API (/api/... na mesma origem). Manda o token de acesso e, se ele tiver vencido,
 * renova a sessão pelo cookie httpOnly e tenta de novo uma vez.
 */
export async function chamarComSessao<T>(caminho: string, init: RequestInit & { json?: unknown } = {}): Promise<T> {
  const { json, ...resto } = init;
  const enviar = async (bearer: string) =>
    fetch(`/api${caminho}`, {
      ...resto,
      credentials: "same-origin",
      headers: { ...(json === undefined ? {} : { "Content-Type": "application/json" }), Authorization: `Bearer ${bearer}`, ...resto.headers },
      body: json === undefined ? resto.body : JSON.stringify(json),
    });

  let resposta = await enviar(await token());
  if (resposta.status === 401) resposta = await enviar(await token(true));
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    throw new ErroApiDesapego(resposta.status, caminho, corpo?.erro ?? "algo deu errado. tente de novo.", corpo?.campos);
  }
  return (resposta.status === 204 ? null : await resposta.json()) as T;
}
