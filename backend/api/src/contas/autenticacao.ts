import type { NextFunction, Request, Response } from "express";
import type { Banco, UsuarioRegistro } from "../banco.js";
import type { Config } from "../config.js";
import { lerTokenAcesso } from "./tokens.js";

/** Usuário do token "Authorization: Bearer …", ou undefined se o token é inválido ou a conta não existe. */
export async function lerUsuarioDoToken(req: Request, banco: Banco, config: Config): Promise<UsuarioRegistro | undefined> {
  const [tipo, token] = (req.get("authorization") ?? "").split(" ");
  const dados = tipo === "Bearer" && token ? await lerTokenAcesso(token, config.jwtSegredo) : null;
  return dados ? banco.usuarioPorId(dados.sub) : undefined;
}

/** Middleware: só passa com login; o usuário fica em res.locals.usuario. */
export function exigirLogin(banco: Banco, config: Config) {
  return async (req: Request, res: Response, next: NextFunction) => {
    const usuario = await lerUsuarioDoToken(req, banco, config);
    if (!usuario) return res.status(401).json({ erro: "entre na sua conta para continuar." });
    res.locals.usuario = usuario;
    next();
  };
}
