import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CalculadoraPreco } from "@desapego/core/pricing";
import request from "supertest";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { criarApp } from "../app.js";
import { abrirBanco, type Banco } from "../banco.js";
import type { Config } from "../config.js";
import type { ConfiguracaoPort } from "../configuracao/configuracao.js";
import { ArmazenamentoLocal } from "./armazenamento.js";
import { repositorioAnuncios } from "./repositorio.js";

/*
 * Testes do Req. 006 (anúncios e simulador). Os percentuais abaixo são valores de TESTE, escolhidos
 * para exercitar o cálculo: a comissão e a taxa reais vêm da configuração definida pelo admin.
 */
const TAXAS_TESTE = { comissaoPb: 1250, taxaPixPb: 99 };

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452000000010000000108060000001f15c4890000000d4944415478da63f8cfc0f01f0005000201a1e5a0a10000000049454e44ae426082", "hex");
const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0xff, 0xd9]);

let pasta: string;
let banco: Banco;
let app: ReturnType<typeof criarApp>;
let taxas: typeof TAXAS_TESTE | null;
let temChavePix: boolean;

const config = (): Config => ({
  porta: 0,
  arquivoBanco: ":memory:",
  jwtSegredo: new TextEncoder().encode("segredo-de-teste-com-mais-de-32-caracteres"),
  acessoMinutos: 15,
  refreshDias: 30,
  cookieNome: "desapego_refresh",
  cookiePath: "/auth",
  cookieSeguro: false,
  pastaFotos: pasta,
  prefixoFotos: "/uploads",
  fotoMaxBytes: 1024, // limite pequeno para testar o tamanho máximo
  arquivoConfiguracao: "",
});

beforeEach(() => {
  pasta = mkdtempSync(join(tmpdir(), "desapego-fotos-"));
  banco = abrirBanco(":memory:");
  taxas = TAXAS_TESTE;
  temChavePix = true;
  const configuracao: ConfiguracaoPort = {
    obterTaxas: () => taxas,
    obterFaixaSugerida: (cat, cond) => (cat === "bolsas" && cond === "otimo_estado" ? { minCentavos: 5000, maxCentavos: 9000 } : null),
  };
  const c = config();
  app = criarApp(banco, c, Date.now, {
    configuracao,
    contas: { possuiChavePix: () => temChavePix },
    armazenamento: new ArmazenamentoLocal(pasta, "/uploads", c.jwtSegredo),
  });
});

afterEach(() => {
  banco.fechar();
  rmSync(pasta, { recursive: true, force: true });
});

let contador = 0;
async function novaConta() {
  contador++;
  const res = await request(app)
    .post("/auth/cadastro")
    .send({ nome: "Vendedora Teste", email: `vendedora${contador}@exemplo.com`, senha: "garimpo123" })
    .expect(201);
  return `Bearer ${res.body.accessToken}`;
}

/** Pede URLs pré-assinadas e sobe cada arquivo, como o navegador faz. */
async function subirFotos(auth: string, arquivos: { tipo: string; dados: Buffer }[]) {
  const pedido = await request(app)
    .post("/anuncios/fotos")
    .set("Authorization", auth)
    .send({ arquivos: arquivos.map((a) => ({ tipo: a.tipo, tamanhoBytes: a.dados.length })) })
    .expect(201);
  for (const [i, foto] of pedido.body.fotos.entries()) {
    await request(app).put(foto.urlUpload).set("Content-Type", arquivos[i].tipo).send(arquivos[i].dados).expect(204);
  }
  return pedido.body.fotos.map((f: { chave: string }) => f.chave) as string[];
}

const anuncioValido = (fotos: string[]) => ({
  titulo: "Bolsa de palha com alça",
  descricao: "Palha trançada à mão, alça de couro.",
  categoria: "bolsas",
  tamanho: "único",
  marca: "feito à mão",
  condicao: "otimo_estado",
  precoCentavos: 8990,
  fotos,
});

async function publicar(auth: string, extra: Record<string, unknown> = {}) {
  const fotos = await subirFotos(auth, [{ tipo: "image/png", dados: PNG }]);
  const res = await request(app).post("/anuncios").set("Authorization", auth).send({ ...anuncioValido(fotos), ...extra }).expect(201);
  return res.body;
}

describe("criar anúncio (Req. 004)", () => {
  it("publica um anúncio válido, com preço em centavos e a simulação do valor líquido", async () => {
    const auth = await novaConta();
    const anuncio = await publicar(auth);

    expect(anuncio).toMatchObject({ titulo: "Bolsa de palha com alça", condicao: "otimo_estado", precoCentavos: 8990, status: "disponivel" });
    expect(anuncio.fotos).toHaveLength(1);
    expect(anuncio.simulacao).toEqual(CalculadoraPreco.calcular(8990, TAXAS_TESTE));
    // a foto publicada pode ser vista
    const foto = await request(app).get(anuncio.fotos[0].url).expect(200);
    expect(foto.headers["content-type"]).toBe("image/png");
  });

  it("aceita de 1 a 5 fotos JPG, PNG e WebP", async () => {
    const auth = await novaConta();
    const fotos = await subirFotos(auth, Array.from({ length: 5 }, (_, i) => (i % 2 ? { tipo: "image/jpeg", dados: JPG } : { tipo: "image/png", dados: PNG })));
    const res = await request(app).post("/anuncios").set("Authorization", auth).send(anuncioValido(fotos)).expect(201);
    expect(res.body.fotos.map((f: { chave: string }) => f.chave)).toEqual(fotos);
  });

  it("recusa campos obrigatórios ausentes, avisando cada um", async () => {
    const auth = await novaConta();
    const res = await request(app).post("/anuncios").set("Authorization", auth).send({ marca: "x" }).expect(400);
    expect(Object.keys(res.body.campos).sort()).toEqual(["categoria", "condicao", "descricao", "fotos", "precoCentavos", "tamanho", "titulo"]);
  });

  it("recusa anúncio com 0 fotos e com 6 fotos", async () => {
    const auth = await novaConta();
    const zero = await request(app).post("/anuncios").set("Authorization", auth).send(anuncioValido([])).expect(400);
    expect(zero.body.campos.fotos).toBe("envie pelo menos 1 foto.");

    const seis = await request(app)
      .post("/anuncios/fotos")
      .set("Authorization", auth)
      .send({ arquivos: Array.from({ length: 6 }, () => ({ tipo: "image/png", tamanhoBytes: 100 })) })
      .expect(400);
    expect(seis.body.erro).toBe("envie no máximo 5 fotos.");

    const fotos = await subirFotos(auth, Array.from({ length: 5 }, () => ({ tipo: "image/png", dados: PNG })));
    const extra = await subirFotos(auth, [{ tipo: "image/png", dados: PNG }]);
    const res = await request(app).post("/anuncios").set("Authorization", auth).send(anuncioValido([...fotos, ...extra])).expect(400);
    expect(res.body.campos.fotos).toBe("envie no máximo 5 fotos.");
  });

  it("recusa arquivo que não é imagem: tipo errado no pedido e conteúdo falso no envio", async () => {
    const auth = await novaConta();
    const pdf = await request(app)
      .post("/anuncios/fotos")
      .set("Authorization", auth)
      .send({ arquivos: [{ tipo: "application/pdf", tamanhoBytes: 100 }] })
      .expect(400);
    expect(pdf.body.erro).toBe("envie só imagens JPG, PNG ou WebP.");

    // pede URL como PNG, mas manda um texto: o servidor confere os primeiros bytes
    const pedido = await request(app)
      .post("/anuncios/fotos")
      .set("Authorization", auth)
      .send({ arquivos: [{ tipo: "image/png", tamanhoBytes: 20 }] })
      .expect(201);
    const falso = await request(app).put(pedido.body.fotos[0].urlUpload).set("Content-Type", "image/png").send(Buffer.from("isto não é uma imagem")).expect(415);
    expect(falso.body.erro).toMatch(/não é uma imagem/);

    // e a foto que não subiu não pode entrar num anúncio
    const res = await request(app).post("/anuncios").set("Authorization", auth).send(anuncioValido([pedido.body.fotos[0].chave])).expect(400);
    expect(res.body.campos.fotos).toMatch(/não terminou de subir/);
  });

  it("respeita o limite de tamanho da foto e a validade da URL pré-assinada", async () => {
    const auth = await novaConta();
    await request(app)
      .post("/anuncios/fotos")
      .set("Authorization", auth)
      .send({ arquivos: [{ tipo: "image/png", tamanhoBytes: 5000 }] })
      .expect(400);

    const pedido = await request(app).post("/anuncios/fotos").set("Authorization", auth).send({ arquivos: [{ tipo: "image/png", tamanhoBytes: 10 }] });
    const grande = Buffer.concat([PNG, Buffer.alloc(2000)]);
    await request(app).put(pedido.body.fotos[0].urlUpload).set("Content-Type", "image/png").send(grande).expect(413);

    const adulterada = pedido.body.fotos[0].urlUpload.replace(/sig=[^&]+/, "sig=assinatura-falsa");
    await request(app).put(adulterada).set("Content-Type", "image/png").send(PNG).expect(403);
  });

  it("guarda o preço em centavos inteiros e maior que zero (recusa zero, negativo e quebrado)", async () => {
    const auth = await novaConta();
    const fotos = await subirFotos(auth, [{ tipo: "image/png", dados: PNG }]);
    for (const [preco, mensagem] of [
      [0, "maior que zero"],
      [-500, "maior que zero"],
      [89.9, "centavos inteiros"],
      ["8990", "centavos inteiros"],
    ] as const) {
      const res = await request(app).post("/anuncios").set("Authorization", auth).send({ ...anuncioValido(fotos), precoCentavos: preco }).expect(400);
      expect(res.body.campos.precoCentavos).toMatch(mensagem);
    }
  });

  it("aceita só os selos padronizados de condição", async () => {
    const auth = await novaConta();
    const fotos = await subirFotos(auth, [{ tipo: "image/png", dados: PNG }]);
    const res = await request(app).post("/anuncios").set("Authorization", auth).send({ ...anuncioValido(fotos), condicao: "seminova" }).expect(400);
    expect(res.body.campos.condicao).toBe("escolha a condição da peça.");
  });

  it("exige login, chave Pix e a configuração da plataforma", async () => {
    await request(app).post("/anuncios").send({}).expect(401);

    const auth = await novaConta();
    const fotos = await subirFotos(auth, [{ tipo: "image/png", dados: PNG }]);

    temChavePix = false;
    const semPix = await request(app).post("/anuncios").set("Authorization", auth).send(anuncioValido(fotos)).expect(403);
    expect(semPix.body.erro).toMatch(/chave Pix/);

    temChavePix = true;
    taxas = null;
    const semConfig = await request(app).post("/anuncios").set("Authorization", auth).send(anuncioValido(fotos)).expect(409);
    expect(semConfig.body.erro).toMatch(/ainda não foram configuradas pelo admin/);
  });

  it("não deixa usar foto enviada por outra pessoa", async () => {
    const ana = await novaConta();
    const bia = await novaConta();
    const fotosDaAna = await subirFotos(ana, [{ tipo: "image/png", dados: PNG }]);
    await request(app).post("/anuncios").set("Authorization", bia).send(anuncioValido(fotosDaAna)).expect(400);
  });
});

describe("gerenciar anúncio (Req. 004)", () => {
  it("o vendedor lista, edita, pausa, reativa e exclui os próprios anúncios", async () => {
    const auth = await novaConta();
    const anuncio = await publicar(auth);

    const meus = await request(app).get("/anuncios/meus").set("Authorization", auth).expect(200);
    expect(meus.body.anuncios.map((a: { id: string }) => a.id)).toEqual([anuncio.id]);

    const novasFotos = await subirFotos(auth, [{ tipo: "image/jpeg", dados: JPG }]);
    const editado = await request(app)
      .put(`/anuncios/${anuncio.id}`)
      .set("Authorization", auth)
      .send({ ...anuncioValido(novasFotos), titulo: "Bolsa de palha", precoCentavos: 7990 })
      .expect(200);
    expect(editado.body).toMatchObject({ titulo: "Bolsa de palha", precoCentavos: 7990 });
    // a foto antiga saiu do anúncio e foi apagada
    await request(app).get(anuncio.fotos[0].url).expect(404);

    expect((await request(app).post(`/anuncios/${anuncio.id}/pausar`).set("Authorization", auth).expect(200)).body.status).toBe("pausado");
    await request(app).post(`/anuncios/${anuncio.id}/pausar`).set("Authorization", auth).expect(409);
    expect((await request(app).post(`/anuncios/${anuncio.id}/reativar`).set("Authorization", auth).expect(200)).body.status).toBe("disponivel");

    await request(app).delete(`/anuncios/${anuncio.id}`).set("Authorization", auth).expect(204);
    await request(app).get(`/anuncios/${anuncio.id}`).set("Authorization", auth).expect(404);
    await request(app).get(editado.body.fotos[0].url).expect(404);
  });

  it("bloqueia edição, pausa e exclusão de anúncio de outro vendedor", async () => {
    const dona = await novaConta();
    const outra = await novaConta();
    const anuncio = await publicar(dona);
    const fotos = await subirFotos(outra, [{ tipo: "image/png", dados: PNG }]);

    const edicao = await request(app).put(`/anuncios/${anuncio.id}`).set("Authorization", outra).send(anuncioValido(fotos)).expect(403);
    expect(edicao.body.erro).toBe("esse anúncio é de outra pessoa.");
    await request(app).post(`/anuncios/${anuncio.id}/pausar`).set("Authorization", outra).expect(403);
    await request(app).delete(`/anuncios/${anuncio.id}`).set("Authorization", outra).expect(403);

    const intacto = await request(app).get(`/anuncios/${anuncio.id}`).set("Authorization", dona).expect(200);
    expect(intacto.body).toMatchObject({ titulo: anuncio.titulo, status: "disponivel" });
  });

  it("bloqueia exclusão, edição e pausa de peça vendida ou reservada", async () => {
    const auth = await novaConta();
    const repo = repositorioAnuncios(banco.db);

    for (const status of ["vendido", "reservado"] as const) {
      const anuncio = await publicar(auth);
      repo.mudarStatus(anuncio.id, status); // quem muda o status é o checkout (Módulo 04)

      const exclusao = await request(app).delete(`/anuncios/${anuncio.id}`).set("Authorization", auth).expect(409);
      expect(exclusao.body.erro).toMatch(/reservada ou vendida/);
      await request(app).put(`/anuncios/${anuncio.id}`).set("Authorization", auth).send(anuncioValido(anuncio.fotos.map((f: { chave: string }) => f.chave))).expect(409);
      await request(app).post(`/anuncios/${anuncio.id}/pausar`).set("Authorization", auth).expect(409);
      expect((await request(app).get(`/anuncios/${anuncio.id}`).set("Authorization", auth)).body.status).toBe(status);
    }
  });
});

describe("parâmetros do simulador (Req. 005)", () => {
  it("devolve as taxas configuradas e a faixa sugerida da categoria e condição", async () => {
    const res = await request(app).get("/configuracao/simulacao?categoria=bolsas&condicao=otimo_estado").expect(200);
    expect(res.body).toEqual({ taxas: TAXAS_TESTE, faixa: { minCentavos: 5000, maxCentavos: 9000 } });
    const semFaixa = await request(app).get("/configuracao/simulacao?categoria=masculino&condicao=bom_estado").expect(200);
    expect(semFaixa.body.faixa).toBeNull();
  });

  it("sem configuração do admin, não inventa valores", async () => {
    taxas = null;
    const res = await request(app).get("/configuracao/simulacao").expect(200);
    expect(res.body).toEqual({ taxas: null, faixa: null });
  });

  it("o vendedor pode ignorar a sugestão e definir o preço livremente", async () => {
    const auth = await novaConta();
    const foraDaFaixa = await publicar(auth, { precoCentavos: 25_000 }); // faixa sugerida: R$ 50 a R$ 90
    expect(foraDaFaixa.precoCentavos).toBe(25_000);
  });
});
