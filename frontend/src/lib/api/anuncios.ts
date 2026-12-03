import type { CondicaoAnuncio, StatusAnuncio, TipoFoto } from "@desapego/core/anuncio";
import type { FaixaPreco, Simulacao, Taxas } from "@desapego/core/pricing";
import { chamarComSessao, ErroApiDesapego } from "./sessaoApi";

/** Anúncio como a API devolve para quem anunciou (Req. 004). */
export interface Anuncio {
  id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  tamanho: string;
  marca: string | null;
  condicao: CondicaoAnuncio;
  precoCentavos: number;
  status: StatusAnuncio;
  fotos: { chave: string; url: string }[];
  criadoEm: string;
  atualizadoEm: string;
  /** Quanto o vendedor recebe, ou null enquanto o admin não configurou comissão e taxa. */
  simulacao: Simulacao | null;
}

export interface DadosAnuncio {
  titulo: string;
  descricao: string;
  categoria: string;
  tamanho: string;
  marca: string;
  condicao: CondicaoAnuncio;
  precoCentavos: number;
  fotos: string[];
}

export interface ParametrosSimulacao {
  taxas: Taxas | null;
  faixa: FaixaPreco | null;
}

export interface FotoPreparada {
  chave: string;
  urlUpload: string;
  url: string;
}

export const listarMeusAnuncios = () => chamarComSessao<{ anuncios: Anuncio[] }>("/anuncios/meus").then((r) => r.anuncios);
export const buscarMeuAnuncio = (id: string) => chamarComSessao<Anuncio>(`/anuncios/${encodeURIComponent(id)}`);
export const publicarAnuncio = (dados: DadosAnuncio) => chamarComSessao<Anuncio>("/anuncios", { method: "POST", json: dados });
export const editarAnuncio = (id: string, dados: DadosAnuncio) =>
  chamarComSessao<Anuncio>(`/anuncios/${encodeURIComponent(id)}`, { method: "PUT", json: dados });
export const pausarAnuncio = (id: string) => chamarComSessao<Anuncio>(`/anuncios/${encodeURIComponent(id)}/pausar`, { method: "POST" });
export const reativarAnuncio = (id: string) => chamarComSessao<Anuncio>(`/anuncios/${encodeURIComponent(id)}/reativar`, { method: "POST" });
export const excluirAnuncio = (id: string) => chamarComSessao<null>(`/anuncios/${encodeURIComponent(id)}`, { method: "DELETE" });

/** Pede URLs pré-assinadas para subir as fotos direto no armazenamento. */
export const prepararFotos = (arquivos: { tipo: TipoFoto; tamanhoBytes: number }[]) =>
  chamarComSessao<{ fotos: FotoPreparada[] }>("/anuncios/fotos", { method: "POST", json: { arquivos } }).then((r) => r.fotos);

/** Sobe o arquivo pela URL pré-assinada (não passa pela API de anúncios). */
export async function subirFoto(urlUpload: string, arquivo: File): Promise<void> {
  const resposta = await fetch(urlUpload, { method: "PUT", headers: { "Content-Type": arquivo.type }, body: arquivo });
  if (!resposta.ok) {
    const corpo = await resposta.json().catch(() => null);
    throw new ErroApiDesapego(resposta.status, urlUpload, corpo?.erro ?? "não deu para enviar a foto.");
  }
}

/** Comissão, taxa do Pix e faixa sugerida para a categoria e condição (Req. 005). Rota pública. */
export async function obterParametrosSimulacao(categoria: string, condicao: string): Promise<ParametrosSimulacao> {
  const consulta = new URLSearchParams({ categoria, condicao });
  const resposta = await fetch(`/api/configuracao/simulacao?${consulta}`);
  if (!resposta.ok) throw new ErroApiDesapego(resposta.status, "/configuracao/simulacao", "não deu para carregar o simulador.");
  return resposta.json();
}
