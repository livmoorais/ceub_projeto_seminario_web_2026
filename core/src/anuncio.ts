/**
 * Regras do anúncio (Req. 004) compartilhadas entre o formulário e a API.
 * Categorias e condições são as mesmas da vitrine (frontend/src/types/catalogo.ts).
 */
export const CATEGORIAS = ["feminino", "masculino", "calcados", "bolsas", "acessorios"] as const;
export type Categoria = (typeof CATEGORIAS)[number];

/** Selos padronizados de condição. */
export const CONDICOES = ["nova_com_etiqueta", "otimo_estado", "bom_estado", "com_marcas_de_uso"] as const;
export type CondicaoAnuncio = (typeof CONDICOES)[number];

export const STATUS_ANUNCIO = ["disponivel", "pausado", "reservado", "vendido", "oculto"] as const;
export type StatusAnuncio = (typeof STATUS_ANUNCIO)[number];

export const FOTOS_MIN = 1;
export const FOTOS_MAX = 5;
export const TIPOS_FOTO = ["image/jpeg", "image/png", "image/webp"] as const;
export type TipoFoto = (typeof TIPOS_FOTO)[number];

/** Peça reservada ou vendida já está num pedido: o vendedor não edita, não pausa e não exclui. */
export function podeSerAlterado(status: StatusAnuncio): boolean {
  return status !== "reservado" && status !== "vendido";
}

/** Pausar só um anúncio disponível; reativar só um pausado (oculto pelo admin continua oculto). */
export const podePausar = (status: StatusAnuncio) => status === "disponivel";
export const podeReativar = (status: StatusAnuncio) => status === "pausado";
