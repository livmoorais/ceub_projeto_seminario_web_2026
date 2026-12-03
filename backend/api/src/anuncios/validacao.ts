import { CATEGORIAS, CONDICOES, FOTOS_MAX, FOTOS_MIN, TIPOS_FOTO } from "@desapego/core/anuncio";
import { validarPreco } from "@desapego/core/pricing";
import { z } from "zod";
import { CHAVE_FOTO } from "./armazenamento.js";

const texto = (rotulo: string, max: number) =>
  z
    .string({ error: `informe ${rotulo}.` })
    .trim()
    .min(1, `informe ${rotulo}.`)
    .max(max, `${rotulo} pode ter no máximo ${max} caracteres.`);

/** Campos do anúncio (Req. 004). O backend valida tudo de novo: o formulário nunca é a barreira. */
export const esquemaAnuncio = z.object({
  titulo: texto("o título", 100),
  descricao: texto("a descrição", 2000),
  categoria: z.enum(CATEGORIAS, { error: "escolha uma categoria." }),
  tamanho: texto("o tamanho", 20),
  marca: z
    .string()
    .trim()
    .max(60, "a marca pode ter no máximo 60 caracteres.")
    .nullish()
    .transform((v) => v || null),
  condicao: z.enum(CONDICOES, { error: "escolha a condição da peça." }),
  precoCentavos: z.unknown().superRefine((v, ctx) => {
    const erro = validarPreco(v);
    if (erro) ctx.addIssue({ code: "custom", message: erro });
  }) as z.ZodType<number>,
  fotos: z
    .array(z.string().regex(CHAVE_FOTO, "foto inválida."), { error: `envie de ${FOTOS_MIN} a ${FOTOS_MAX} fotos.` })
    .min(FOTOS_MIN, `envie pelo menos ${FOTOS_MIN} foto.`)
    .max(FOTOS_MAX, `envie no máximo ${FOTOS_MAX} fotos.`)
    .refine((f) => new Set(f).size === f.length, "a mesma foto foi enviada duas vezes."),
});

/** Pedido de URLs de upload: o navegador informa o tipo e o tamanho de cada arquivo. */
export function esquemaPedidoFotos(maxBytes: number) {
  const mb = Math.round(maxBytes / 1024 / 1024);
  return z.object({
    arquivos: z
      .array(
        z.object({
          tipo: z.enum(TIPOS_FOTO, { error: "envie só imagens JPG, PNG ou WebP." }),
          tamanhoBytes: z.number().int().positive("arquivo vazio.").max(maxBytes, `cada foto pode ter no máximo ${mb} MB.`),
        }),
      )
      .min(FOTOS_MIN, `envie pelo menos ${FOTOS_MIN} foto.`)
      .max(FOTOS_MAX, `envie no máximo ${FOTOS_MAX} fotos.`),
  });
}
