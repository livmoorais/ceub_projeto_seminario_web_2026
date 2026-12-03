import type { Categoria, StatusAnuncio } from "@desapego/core/anuncio";

/** Nomes de exibição das categorias (os mesmos do menu da vitrine). */
export const ROTULO_CATEGORIA: Record<Categoria, string> = {
  feminino: "feminino",
  masculino: "masculino",
  calcados: "calçados",
  bolsas: "bolsas",
  acessorios: "acessórios",
};

export const ROTULO_STATUS: Record<StatusAnuncio, string> = {
  disponivel: "no ar",
  pausado: "pausado",
  reservado: "reservado",
  vendido: "vendido",
  oculto: "oculto pela moderação",
};
