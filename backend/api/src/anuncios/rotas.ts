import { randomUUID } from "node:crypto";
import { resolve } from "node:path";
import { podePausar, podeReativar, podeSerAlterado } from "@desapego/core/anuncio";
import { CalculadoraPreco } from "@desapego/core/pricing";
import express, { type Request, type Response } from "express";
import type { Banco, UsuarioRegistro } from "../banco.js";
import type { Config } from "../config.js";
import type { ConfiguracaoPort } from "../configuracao/configuracao.js";
import { exigirLogin } from "../contas/autenticacao.js";
import type { ContasPort } from "../contas/porta.js";
import { errosPorCampo } from "../contas/validacao.js";
import { CHAVE_FOTO, conteudoEhDoTipo, novaChaveFoto, type ArmazenamentoLocal } from "./armazenamento.js";
import type { AnuncioRegistro, RepositorioAnuncios } from "./repositorio.js";
import { esquemaAnuncio, esquemaPedidoFotos } from "./validacao.js";

interface Deps {
  banco: Banco;
  config: Config;
  repo: RepositorioAnuncios;
  armazenamento: ArmazenamentoLocal;
  configuracao: ConfiguracaoPort;
  contas: ContasPort;
}

const ERRO_CONFIGURACAO =
  "a comissão e a taxa do Pix ainda não foram configuradas pelo admin. por enquanto não dá para publicar.";
const ERRO_BLOQUEADO = "peça reservada ou vendida está num pedido e não pode ser alterada.";

/**
 * Módulo de anúncios (Módulo 02, Req. 004 e 005). Rotas montadas em /anuncios, todas com login.
 * Cada vendedor só mexe nos próprios anúncios; peça reservada ou vendida não é editada nem excluída.
 */
export function rotasAnuncios({ banco, config, repo, armazenamento, configuracao, contas }: Deps) {
  const rotas = express.Router();
  rotas.use(exigirLogin(banco, config));

  const usuario = (res: Response) => res.locals.usuario as UsuarioRegistro;

  /** Anúncio do usuário logado, ou responde 404 (não existe) / 403 (é de outra pessoa). */
  function meuAnuncio(req: Request, res: Response): AnuncioRegistro | undefined {
    const anuncio = repo.porId(String(req.params.id));
    if (!anuncio) {
      res.status(404).json({ erro: "anúncio não encontrado." });
      return;
    }
    if (anuncio.vendedor_id !== usuario(res).id) {
      res.status(403).json({ erro: "esse anúncio é de outra pessoa." });
      return;
    }
    return anuncio;
  }

  function publico(a: AnuncioRegistro) {
    const taxas = configuracao.obterTaxas();
    return {
      id: a.id,
      titulo: a.titulo,
      descricao: a.descricao,
      categoria: a.categoria,
      tamanho: a.tamanho,
      marca: a.marca,
      condicao: a.condicao,
      precoCentavos: a.preco_centavos,
      status: a.status,
      fotos: repo.fotosDoAnuncio(a.id).map((f) => ({ chave: f.chave, url: armazenamento.urlPublica(f.chave) })),
      criadoEm: a.criado_em,
      atualizadoEm: a.atualizado_em,
      // valor que o vendedor recebe, pela mesma função do simulador
      simulacao: taxas ? CalculadoraPreco.calcular(a.preco_centavos, taxas) : null,
    };
  }

  /** Fotos precisam ter sido enviadas por quem está anunciando e não podem estar em outro anúncio. */
  function erroFotos(fotos: string[], dono: string, anuncioId?: string): string | null {
    for (const chave of fotos) {
      const foto = repo.foto(chave);
      if (!foto || foto.usuario_id !== dono) return "uma das fotos não foi encontrada. envie de novo.";
      if (!foto.enviada_em || !armazenamento.existe(chave)) return "uma das fotos ainda não terminou de subir.";
      if (foto.anuncio_id && foto.anuncio_id !== anuncioId) return "uma das fotos já está em outro anúncio.";
    }
    return null;
  }

  /** Validação comum de publicar e editar. Responde e devolve undefined se algo estiver errado. */
  function validar(req: Request, res: Response, anuncioId?: string) {
    const dados = esquemaAnuncio.safeParse(req.body);
    if (!dados.success) {
      res.status(400).json({ erro: "confira os dados do anúncio.", campos: errosPorCampo(dados.error) });
      return;
    }
    if (!contas.possuiChavePix(usuario(res).id)) {
      res.status(403).json({ erro: "cadastre sua chave Pix antes de anunciar." });
      return;
    }
    if (!configuracao.obterTaxas()) {
      res.status(409).json({ erro: ERRO_CONFIGURACAO });
      return;
    }
    const erro = erroFotos(dados.data.fotos, usuario(res).id, anuncioId);
    if (erro) {
      res.status(400).json({ erro, campos: { fotos: erro } });
      return;
    }
    const { precoCentavos, fotos, ...resto } = dados.data;
    return { dados: { ...resto, preco_centavos: precoCentavos }, fotos };
  }

  // URLs pré-assinadas para o navegador subir as fotos direto no armazenamento
  rotas.post("/fotos", (req, res) => {
    const pedido = esquemaPedidoFotos(config.fotoMaxBytes).safeParse(req.body);
    if (!pedido.success) {
      const campos = errosPorCampo(pedido.error);
      return res.status(400).json({ erro: Object.values(campos)[0] ?? "pedido inválido.", campos });
    }
    const fotos = pedido.data.arquivos.map(({ tipo }) => {
      const chave = novaChaveFoto(tipo);
      repo.registrarFoto(chave, usuario(res).id, tipo);
      return { chave, ...armazenamento.gerarUrlUpload(chave, tipo, config.fotoMaxBytes), url: armazenamento.urlPublica(chave) };
    });
    res.status(201).json({ fotos });
  });

  rotas.post("/", (req, res) => {
    const ok = validar(req, res);
    if (!ok) return;
    const id = randomUUID();
    repo.criar(id, usuario(res).id, ok.dados, ok.fotos);
    res.status(201).json(publico(repo.porId(id)!));
  });

  rotas.get("/meus", (_req, res) => {
    res.json({ anuncios: repo.doVendedor(usuario(res).id).map(publico) });
  });

  rotas.get("/:id", (req, res) => {
    const anuncio = meuAnuncio(req, res);
    if (anuncio) res.json(publico(anuncio));
  });

  rotas.put("/:id", (req, res) => {
    const anuncio = meuAnuncio(req, res);
    if (!anuncio) return;
    if (!podeSerAlterado(anuncio.status)) return res.status(409).json({ erro: ERRO_BLOQUEADO });
    const ok = validar(req, res, anuncio.id);
    if (!ok) return;
    const antes = repo.fotosDoAnuncio(anuncio.id).map((f) => f.chave);
    repo.atualizar(anuncio.id, ok.dados, ok.fotos);
    // fotos que saíram do anúncio são apagadas
    for (const chave of antes.filter((c) => !ok.fotos.includes(c))) {
      armazenamento.remover(chave);
      repo.apagarFoto(chave);
    }
    res.json(publico(repo.porId(anuncio.id)!));
  });

  rotas.post("/:id/pausar", (req, res) => {
    const anuncio = meuAnuncio(req, res);
    if (!anuncio) return;
    if (!podePausar(anuncio.status)) return res.status(409).json({ erro: "só dá para pausar um anúncio disponível." });
    repo.mudarStatus(anuncio.id, "pausado");
    res.json(publico(repo.porId(anuncio.id)!));
  });

  rotas.post("/:id/reativar", (req, res) => {
    const anuncio = meuAnuncio(req, res);
    if (!anuncio) return;
    if (!podeReativar(anuncio.status)) return res.status(409).json({ erro: "só dá para reativar um anúncio pausado." });
    repo.mudarStatus(anuncio.id, "disponivel");
    res.json(publico(repo.porId(anuncio.id)!));
  });

  rotas.delete("/:id", (req, res) => {
    const anuncio = meuAnuncio(req, res);
    if (!anuncio) return;
    if (!podeSerAlterado(anuncio.status)) return res.status(409).json({ erro: ERRO_BLOQUEADO });
    for (const foto of repo.fotosDoAnuncio(anuncio.id)) armazenamento.remover(foto.chave);
    repo.excluir(anuncio.id);
    res.status(204).end();
  });

  return rotas;
}

/**
 * /uploads: recebe a foto pela URL pré-assinada (PUT) e serve as fotos publicadas (GET).
 * Aceita só JPG, PNG e WebP de verdade (confere os primeiros bytes) e respeita o limite de tamanho.
 */
export function rotasUploads(repo: RepositorioAnuncios, armazenamento: ArmazenamentoLocal, config: Config) {
  const rotas = express.Router();

  rotas.put("/:chave", express.raw({ type: () => true, limit: config.fotoMaxBytes }), (req, res) => {
    const chave = String(req.params.chave);
    const foto = CHAVE_FOTO.test(chave) ? repo.foto(chave) : undefined;
    if (!foto) return res.status(404).json({ erro: "envio não encontrado." });
    const assinado = armazenamento.validarAssinatura(chave, req.query);
    if (!assinado || assinado.tipo !== foto.tipo) return res.status(403).json({ erro: "link de envio inválido ou vencido." });
    if (foto.enviada_em) return res.status(409).json({ erro: "essa foto já foi enviada." });

    const dados = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    if (req.get("content-type") !== assinado.tipo) return res.status(415).json({ erro: "o tipo do arquivo não confere." });
    if (dados.length === 0) return res.status(400).json({ erro: "arquivo vazio." });
    if (dados.length > assinado.max) return res.status(413).json({ erro: "a foto passou do tamanho máximo." });
    if (!conteudoEhDoTipo(dados, assinado.tipo)) {
      return res.status(415).json({ erro: "o arquivo não é uma imagem JPG, PNG ou WebP." });
    }
    armazenamento.gravar(chave, dados);
    repo.marcarFotoEnviada(chave);
    res.status(204).end();
  });

  rotas.get("/:chave", (req, res) => {
    const chave = String(req.params.chave);
    const foto = CHAVE_FOTO.test(chave) ? repo.foto(chave) : undefined;
    if (!foto?.enviada_em || !armazenamento.existe(chave)) return res.status(404).json({ erro: "foto não encontrada." });
    res.type(foto.tipo).set("Cache-Control", "public, max-age=31536000, immutable");
    res.sendFile(resolve(armazenamento.caminho(chave)));
  });

  return rotas;
}
