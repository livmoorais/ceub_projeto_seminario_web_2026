import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { existsSync, mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { TipoFoto } from "@desapego/core/anuncio";

/**
 * ArmazenamentoFotos (UML do UC02). As fotos sobem direto do navegador por uma URL pré-assinada, sem
 * passar pela API de anúncios. No sistema final é o S3; aqui é uma pasta local que funciona igual:
 * a URL é assinada (HMAC), expira em 10 minutos e vale para um tipo e um tamanho máximo.
 */
export interface ArmazenamentoFotos {
  gerarUrlUpload(chave: string, tipo: TipoFoto, maxBytes: number): { urlUpload: string; expiraEm: string };
  urlPublica(chave: string): string;
  existe(chave: string): boolean;
  remover(chave: string): void;
}

const EXTENSAO: Record<TipoFoto, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
export const novaChaveFoto = (tipo: TipoFoto) => `${randomUUID()}.${EXTENSAO[tipo]}`;
export const CHAVE_FOTO = /^[0-9a-f-]{36}\.(jpg|png|webp)$/;

/** Confere pelos primeiros bytes (assinatura do formato) se o arquivo é mesmo do tipo declarado. */
export function conteudoEhDoTipo(dados: Buffer, tipo: TipoFoto): boolean {
  if (tipo === "image/jpeg") return dados.length > 3 && dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff;
  if (tipo === "image/png") return dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return dados.subarray(0, 4).toString("ascii") === "RIFF" && dados.subarray(8, 12).toString("ascii") === "WEBP";
}

export class ArmazenamentoLocal implements ArmazenamentoFotos {
  constructor(
    private pasta: string,
    private prefixoPublico: string,
    private segredo: Uint8Array,
    private agora: () => number = Date.now,
  ) {
    mkdirSync(pasta, { recursive: true });
  }

  private assinar(chave: string, tipo: string, max: number, exp: number) {
    return createHmac("sha256", this.segredo).update(`${chave}|${tipo}|${max}|${exp}`).digest("base64url");
  }

  gerarUrlUpload(chave: string, tipo: TipoFoto, maxBytes: number) {
    const exp = this.agora() + 10 * 60_000;
    const params = new URLSearchParams({ tipo, max: String(maxBytes), exp: String(exp), sig: this.assinar(chave, tipo, maxBytes, exp) });
    return { urlUpload: `${this.prefixoPublico}/${chave}?${params}`, expiraEm: new Date(exp).toISOString() };
  }

  /** Confere a assinatura e o prazo de uma URL de upload. Devolve o tipo e o limite assinados, ou null. */
  validarAssinatura(chave: string, q: Record<string, unknown>): { tipo: TipoFoto; max: number } | null {
    const { tipo, max, exp, sig } = q;
    if (![tipo, max, exp, sig].every((v) => typeof v === "string")) return null;
    const esperado = Buffer.from(this.assinar(chave, tipo as string, Number(max), Number(exp)));
    const recebido = Buffer.from(sig as string);
    if (esperado.length !== recebido.length || !timingSafeEqual(esperado, recebido)) return null;
    if (Number(exp) < this.agora()) return null;
    return { tipo: tipo as TipoFoto, max: Number(max) };
  }

  gravar(chave: string, dados: Buffer) {
    writeFileSync(join(this.pasta, chave), dados);
  }

  caminho(chave: string) {
    return join(this.pasta, chave);
  }

  urlPublica(chave: string) {
    return `${this.prefixoPublico}/${chave}`;
  }

  existe(chave: string) {
    return CHAVE_FOTO.test(chave) && existsSync(join(this.pasta, chave));
  }

  remover(chave: string) {
    if (CHAVE_FOTO.test(chave)) rmSync(join(this.pasta, chave), { force: true });
  }
}
