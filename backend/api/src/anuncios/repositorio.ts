import type { DatabaseSync } from "node:sqlite";
import type { CondicaoAnuncio, StatusAnuncio } from "@desapego/core/anuncio";

export interface AnuncioRegistro {
  id: string;
  vendedor_id: string;
  titulo: string;
  descricao: string;
  categoria: string;
  tamanho: string;
  marca: string | null;
  condicao: CondicaoAnuncio;
  preco_centavos: number;
  status: StatusAnuncio;
  criado_em: string;
  atualizado_em: string;
}

export interface FotoRegistro {
  chave: string;
  usuario_id: string;
  tipo: string;
  enviada_em: string | null;
  anuncio_id: string | null;
  ordem: number | null;
}

export type DadosAnuncio = Pick<
  AnuncioRegistro,
  "titulo" | "descricao" | "categoria" | "tamanho" | "marca" | "condicao" | "preco_centavos"
>;

/** Tabelas e consultas do módulo de anúncios (Req. 004). */
export function repositorioAnuncios(db: DatabaseSync) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS anuncios (
      id TEXT PRIMARY KEY,
      vendedor_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      titulo TEXT NOT NULL,
      descricao TEXT NOT NULL,
      categoria TEXT NOT NULL,
      tamanho TEXT NOT NULL,
      marca TEXT,
      condicao TEXT NOT NULL CHECK (condicao IN ('nova_com_etiqueta', 'otimo_estado', 'bom_estado', 'com_marcas_de_uso')),
      preco_centavos INTEGER NOT NULL CHECK (preco_centavos > 0),
      status TEXT NOT NULL DEFAULT 'disponivel' CHECK (status IN ('disponivel', 'pausado', 'reservado', 'vendido', 'oculto')),
      criado_em TEXT NOT NULL,
      atualizado_em TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS anuncios_vendedor ON anuncios (vendedor_id);
    CREATE TABLE IF NOT EXISTS fotos (
      chave TEXT PRIMARY KEY,
      usuario_id TEXT NOT NULL REFERENCES usuarios(id) ON DELETE CASCADE,
      tipo TEXT NOT NULL,
      enviada_em TEXT,
      anuncio_id TEXT REFERENCES anuncios(id) ON DELETE CASCADE,
      ordem INTEGER,
      criado_em TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS fotos_anuncio ON fotos (anuncio_id);
  `);

  const agora = () => new Date().toISOString();
  const q = {
    inserir: db.prepare(`INSERT INTO anuncios (id, vendedor_id, titulo, descricao, categoria, tamanho, marca, condicao, preco_centavos, criado_em, atualizado_em)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    atualizar: db.prepare(`UPDATE anuncios SET titulo = ?, descricao = ?, categoria = ?, tamanho = ?, marca = ?, condicao = ?,
      preco_centavos = ?, atualizado_em = ? WHERE id = ?`),
    status: db.prepare("UPDATE anuncios SET status = ?, atualizado_em = ? WHERE id = ?"),
    excluir: db.prepare("DELETE FROM anuncios WHERE id = ?"),
    porId: db.prepare("SELECT * FROM anuncios WHERE id = ?"),
    doVendedor: db.prepare("SELECT * FROM anuncios WHERE vendedor_id = ? ORDER BY criado_em DESC"),
    novaFoto: db.prepare("INSERT INTO fotos (chave, usuario_id, tipo, criado_em) VALUES (?, ?, ?, ?)"),
    foto: db.prepare("SELECT * FROM fotos WHERE chave = ?"),
    fotoEnviada: db.prepare("UPDATE fotos SET enviada_em = ? WHERE chave = ? AND enviada_em IS NULL"),
    soltarFotos: db.prepare("UPDATE fotos SET anuncio_id = NULL, ordem = NULL WHERE anuncio_id = ?"),
    prenderFoto: db.prepare("UPDATE fotos SET anuncio_id = ?, ordem = ? WHERE chave = ?"),
    fotosDoAnuncio: db.prepare("SELECT * FROM fotos WHERE anuncio_id = ? ORDER BY ordem"),
    fotosSoltas: db.prepare("SELECT chave FROM fotos WHERE anuncio_id IS NULL AND usuario_id = ?"),
    apagarFoto: db.prepare("DELETE FROM fotos WHERE chave = ?"),
  };

  /** Liga as fotos ao anúncio na ordem enviada (a primeira é a capa). */
  const prender = (anuncioId: string, fotos: string[]) => {
    q.soltarFotos.run(anuncioId);
    fotos.forEach((chave, ordem) => q.prenderFoto.run(anuncioId, ordem, chave));
  };

  const emTransacao = <T>(fn: () => T): T => {
    db.exec("BEGIN");
    try {
      const r = fn();
      db.exec("COMMIT");
      return r;
    } catch (erro) {
      db.exec("ROLLBACK");
      throw erro;
    }
  };

  return {
    criar(id: string, vendedorId: string, d: DadosAnuncio, fotos: string[]) {
      emTransacao(() => {
        const t = agora();
        q.inserir.run(id, vendedorId, d.titulo, d.descricao, d.categoria, d.tamanho, d.marca, d.condicao, d.preco_centavos, t, t);
        prender(id, fotos);
      });
    },
    atualizar(id: string, d: DadosAnuncio, fotos: string[]) {
      emTransacao(() => {
        q.atualizar.run(d.titulo, d.descricao, d.categoria, d.tamanho, d.marca, d.condicao, d.preco_centavos, agora(), id);
        prender(id, fotos);
      });
    },
    mudarStatus: (id: string, status: StatusAnuncio) => q.status.run(status, agora(), id),
    excluir: (id: string) => q.excluir.run(id),
    porId: (id: string) => q.porId.get(id) as AnuncioRegistro | undefined,
    doVendedor: (vendedorId: string) => q.doVendedor.all(vendedorId) as unknown as AnuncioRegistro[],
    registrarFoto: (chave: string, usuarioId: string, tipo: string) => q.novaFoto.run(chave, usuarioId, tipo, agora()),
    foto: (chave: string) => q.foto.get(chave) as FotoRegistro | undefined,
    marcarFotoEnviada: (chave: string) => q.fotoEnviada.run(agora(), chave).changes > 0,
    fotosDoAnuncio: (anuncioId: string) => q.fotosDoAnuncio.all(anuncioId) as unknown as FotoRegistro[],
    fotosSoltas: (usuarioId: string) => (q.fotosSoltas.all(usuarioId) as { chave: string }[]).map((f) => f.chave),
    apagarFoto: (chave: string) => q.apagarFoto.run(chave),
  };
}

export type RepositorioAnuncios = ReturnType<typeof repositorioAnuncios>;
