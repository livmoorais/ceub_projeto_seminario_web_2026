import { randomUUID } from "node:crypto";
import express, { type Response } from "express";
import type { Banco, UsuarioRegistro } from "../banco.js";
import type { Config } from "../config.js";
import { lerUsuarioDoToken } from "./autenticacao.js";
import { LimiteTentativas } from "./limite.js";
import { conferirSenha, gerarHashSenha } from "./senhas.js";
import { gerarTokenAcesso, gerarTokenRefresh, hashToken } from "./tokens.js";
import { errosPorCampo, esquemaCadastro, esquemaLogin } from "./validacao.js";

const MINUTO = 60_000;
const ERRO_CREDENCIAIS = "e-mail ou senha incorretos.";

/** Dados públicos do usuário: a senha (nem o hash) nunca sai do serviço. */
const publico = (u: UsuarioRegistro) => ({ id: u.id, nome: u.nome, email: u.email });

/**
 * Módulo de contas (Módulo 01, Req. 001). Rotas montadas em /auth:
 * POST /cadastro, POST /login, POST /refresh, POST /logout e GET /me.
 */
export function rotasContas(banco: Banco, config: Config, agora: () => number) {
  // 5 erros em 15 min bloqueiam por 15 min (por e-mail e por IP); cadastro: 10 por hora por IP
  const falhasLogin = new LimiteTentativas(5, 15 * MINUTO, 15 * MINUTO, agora);
  const cadastros = new LimiteTentativas(10, 60 * MINUTO, 60 * MINUTO, agora);

  async function abrirSessao(res: Response, usuario: UsuarioRegistro) {
    const refresh = gerarTokenRefresh();
    const expira = new Date(agora() + config.refreshDias * 24 * 60 * MINUTO);
    banco.criarSessao({ id: randomUUID(), usuario_id: usuario.id, token_hash: hashToken(refresh), expira_em: expira.toISOString() });
    res.cookie(config.cookieNome, refresh, {
      httpOnly: true,
      secure: config.cookieSeguro,
      sameSite: "strict",
      path: config.cookiePath,
      expires: expira,
    });
    const acesso = await gerarTokenAcesso({ sub: usuario.id, nome: usuario.nome, perfil: usuario.perfil }, config.jwtSegredo, config.acessoMinutos);
    return { usuario: publico(usuario), accessToken: acesso.token, expiraEm: acesso.expiraEm };
  }

  const limparCookie = (res: Response) =>
    res.clearCookie(config.cookieNome, { httpOnly: true, secure: config.cookieSeguro, sameSite: "strict", path: config.cookiePath });

  const bloqueado = (res: Response, ate: number) => {
    res.set("Retry-After", String(Math.ceil((ate - agora()) / 1000)));
    return res.status(429).json({ erro: "muitas tentativas seguidas. espere alguns minutos e tente de novo." });
  };

  const rotas = express.Router();

  rotas.get("/saude", (_req, res) => {
    res.json({ ok: true });
  });

  rotas.post("/cadastro", async (req, res) => {
    const ip = req.ip ?? "desconhecido";
    const ate = cadastros.bloqueadoAte(`ip:${ip}`);
    if (ate) return bloqueado(res, ate);

    const dados = esquemaCadastro.safeParse(req.body);
    if (!dados.success) return res.status(400).json({ erro: "confira os dados do formulário.", campos: errosPorCampo(dados.error) });
    cadastros.registrarFalha(`ip:${ip}`); // conta cada cadastro feito pelo IP

    const { nome, email, senha } = dados.data;
    if (banco.usuarioPorEmail(email)) return res.status(409).json({ erro: "já existe uma conta com esse e-mail." });

    const usuario: UsuarioRegistro = {
      id: randomUUID(),
      nome,
      email,
      senha_hash: await gerarHashSenha(senha),
      perfil: "USUARIO",
      criado_em: new Date(agora()).toISOString(),
    };
    try {
      banco.criarUsuario(usuario);
    } catch (erro) {
      // corrida entre dois cadastros com o mesmo e-mail: a restrição UNIQUE do banco decide
      if (String(erro).includes("UNIQUE")) return res.status(409).json({ erro: "já existe uma conta com esse e-mail." });
      throw erro;
    }
    res.status(201).json(await abrirSessao(res, usuario));
  });

  rotas.post("/login", async (req, res) => {
    const dados = esquemaLogin.safeParse(req.body);
    if (!dados.success) return res.status(400).json({ erro: "confira os dados do formulário.", campos: errosPorCampo(dados.error) });

    const { email, senha } = dados.data;
    const chaves = [`email:${email}`, `ip:${req.ip ?? "desconhecido"}`];
    const ate = Math.max(...chaves.map((c) => falhasLogin.bloqueadoAte(c) ?? 0));
    if (ate > agora()) return bloqueado(res, ate);

    const usuario = banco.usuarioPorEmail(email);
    if (!(await conferirSenha(senha, usuario?.senha_hash))) {
      chaves.forEach((c) => falhasLogin.registrarFalha(c));
      return res.status(401).json({ erro: ERRO_CREDENCIAIS });
    }
    falhasLogin.limpar(chaves[0]);
    res.json(await abrirSessao(res, usuario!));
  });

  rotas.post("/refresh", async (req, res) => {
    const token: string | undefined = req.cookies?.[config.cookieNome];
    const sessao = token ? banco.sessaoPorHash(hashToken(token)) : undefined;
    if (!sessao) {
      limparCookie(res);
      return res.status(401).json({ erro: "sessão expirada. entre de novo." });
    }
    if (sessao.revogada_em) {
      // um refresh token já usado voltou: pode ter sido roubado. Derruba todas as sessões da conta.
      banco.revogarSessoesDoUsuario(sessao.usuario_id);
      limparCookie(res);
      return res.status(401).json({ erro: "sessão expirada. entre de novo." });
    }
    const usuario = banco.usuarioPorId(sessao.usuario_id);
    if (!usuario || new Date(sessao.expira_em).getTime() <= agora()) {
      banco.revogarSessao(sessao.id);
      limparCookie(res);
      return res.status(401).json({ erro: "sessão expirada. entre de novo." });
    }
    // rotação: cada refresh token vale uma vez só
    banco.revogarSessao(sessao.id);
    res.json(await abrirSessao(res, usuario));
  });

  rotas.post("/logout", (req, res) => {
    const token: string | undefined = req.cookies?.[config.cookieNome];
    const sessao = token ? banco.sessaoPorHash(hashToken(token)) : undefined;
    if (sessao) banco.revogarSessao(sessao.id);
    limparCookie(res);
    res.status(204).end();
  });

  rotas.get("/me", async (req, res) => {
    const usuario = await lerUsuarioDoToken(req, banco, config);
    if (!usuario) return res.status(401).json({ erro: "não autenticado." });
    res.json({ usuario: publico(usuario) });
  });

  return rotas;
}
