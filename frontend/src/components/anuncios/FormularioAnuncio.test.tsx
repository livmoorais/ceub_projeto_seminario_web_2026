import { act, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useSessao } from "@/lib/sessao";
import { FormularioAnuncio } from "./FormularioAnuncio";

/*
 * Os percentuais aqui são valores de TESTE (a configuração real vem do admin):
 * comissão 12,5% e taxa do Pix 0,99%.
 */
const TAXAS = { comissaoPb: 1250, taxaPixPb: 99 };
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);

function respostas({ taxas = TAXAS as typeof TAXAS | null, faixa = null as null | { minCentavos: number; maxCentavos: number } } = {}) {
  let n = 0;
  return vi.fn(async (url: string, init?: RequestInit) => {
    if (url.startsWith("/api/configuracao/simulacao")) return new Response(JSON.stringify({ taxas, faixa }));
    if (url === "/api/anuncios/fotos") {
      const { arquivos } = JSON.parse(String(init?.body));
      const fotos = arquivos.map(() => {
        n++;
        return { chave: `00000000-0000-0000-0000-00000000000${n}.png`, urlUpload: `/api/uploads/x${n}`, url: `/api/uploads/x${n}` };
      });
      return new Response(JSON.stringify({ fotos }), { status: 201 });
    }
    if (url.startsWith("/api/uploads/")) return new Response(null, { status: 204 });
    return new Response("{}", { status: 404 });
  });
}

function preparar(fetchFalso: ReturnType<typeof respostas>) {
  vi.stubGlobal("fetch", fetchFalso);
  vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:previa" }));
  useSessao.setState({ sessao: { usuario: { id: "1", nome: "Ana Souza", email: "ana@exemplo.com" }, accessToken: "ey.x.y", expiraEm: "" } });
}

afterEach(() => {
  vi.unstubAllGlobals();
  useSessao.setState({ sessao: null });
});

const simulador = () => screen.getByRole("region", { name: "quanto você recebe" });

describe("FormularioAnuncio + simulador de ganho", () => {
  it("atualiza preço, comissão, taxa do Pix e valor líquido a cada tecla", async () => {
    const user = userEvent.setup();
    preparar(respostas());
    render(<FormularioAnuncio textoBotao="publicar anúncio" textoEnviando="publicando…" aoSalvar={vi.fn()} />);

    await screen.findByText("comissão da plataforma (12,5%)");
    expect(within(simulador()).getByText("taxa do Pix (0,99%)")).toBeInTheDocument();

    const preco = screen.getByLabelText("preço de venda");
    await user.type(preco, "100");
    expect(within(simulador()).getByText(/R\$\s100,00/)).toBeInTheDocument();
    expect(within(simulador()).getByText(/−\sR\$\s12,50/)).toBeInTheDocument();
    expect(within(simulador()).getByText(/−\sR\$\s0,99/)).toBeInTheDocument();
    expect(within(simulador()).getByText(/R\$\s86,51/)).toBeInTheDocument();

    // R$ 100,50: comissão 12,5625 → 12,56; taxa 0,99495 → 0,99; líquido 100,50 − 12,56 − 0,99 = 86,95
    await user.type(preco, ",5");
    expect(within(simulador()).getByText(/R\$\s100,50/)).toBeInTheDocument();
    expect(within(simulador()).getByText(/−\sR\$\s12,56/)).toBeInTheDocument();
    expect(within(simulador()).getByText(/R\$\s86,95/)).toBeInTheDocument();
  });

  it("sem configuração do admin, avisa e bloqueia a publicação, sem inventar valores", async () => {
    preparar(respostas({ taxas: null }));
    render(<FormularioAnuncio textoBotao="publicar anúncio" textoEnviando="publicando…" aoSalvar={vi.fn()} />);

    expect(await screen.findByText("o simulador ainda não está disponível")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "publicar anúncio" })).not.toBeInTheDocument();
    expect(screen.getByText(/publicação bloqueada até o admin definir/)).toBeInTheDocument();
    expect(screen.queryByText(/%\)/)).not.toBeInTheDocument();
  });

  it("mostra a faixa sugerida, mas aceita um preço fora dela", async () => {
    const user = userEvent.setup();
    preparar(respostas({ faixa: { minCentavos: 5000, maxCentavos: 9000 } }));
    const aoSalvar = vi.fn().mockResolvedValue(undefined);
    render(<FormularioAnuncio textoBotao="publicar anúncio" textoEnviando="publicando…" aoSalvar={aoSalvar} />);

    await user.upload(screen.getByLabelText(/escolher fotos/), new File([PNG], "bolsa.png", { type: "image/png" }));
    await screen.findByText("capa");
    await user.type(screen.getByLabelText("título"), "Bolsa de palha");
    await user.type(screen.getByLabelText("descrição"), "Palha trançada à mão.");
    await user.selectOptions(screen.getByLabelText("categoria"), "bolsas");
    await user.type(screen.getByLabelText("tamanho"), "único");
    await user.click(screen.getByRole("radio", { name: /ótimo estado/ }));
    expect(await screen.findByText(/costumam sair entre R\$\s50,00 e R\$\s90,00/)).toBeInTheDocument();

    await user.type(screen.getByLabelText("preço de venda"), "250");
    await user.click(screen.getByRole("button", { name: "publicar anúncio" }));

    expect(aoSalvar).toHaveBeenCalledWith(
      expect.objectContaining({ precoCentavos: 25000, condicao: "otimo_estado", categoria: "bolsas", fotos: ["00000000-0000-0000-0000-000000000001.png"] }),
    );
  });

  it("mostra os erros e foca o primeiro campo, sem enviar", async () => {
    const user = userEvent.setup();
    preparar(respostas());
    const aoSalvar = vi.fn();
    render(<FormularioAnuncio textoBotao="publicar anúncio" textoEnviando="publicando…" aoSalvar={aoSalvar} />);
    await screen.findByText("comissão da plataforma (12,5%)");

    await user.type(screen.getByLabelText("preço de venda"), "0");
    await user.click(screen.getByRole("button", { name: "publicar anúncio" }));

    expect(aoSalvar).not.toHaveBeenCalled();
    expect(screen.getByText("envie pelo menos 1 foto.")).toBeInTheDocument();
    expect(screen.getByLabelText("título")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByLabelText("preço de venda")).toHaveAccessibleDescription(/maior que zero/);
  });

  it("recusa arquivo que não é imagem e mais de 5 fotos, antes de enviar", async () => {
    const user = userEvent.setup({ applyAccept: false });
    const fetchFalso = respostas();
    preparar(fetchFalso);
    render(<FormularioAnuncio textoBotao="publicar anúncio" textoEnviando="publicando…" aoSalvar={vi.fn()} />);

    await user.upload(screen.getByLabelText(/escolher fotos/), new File(["%PDF"], "nota.pdf", { type: "application/pdf" }));
    expect(await screen.findByText("“nota.pdf” não é JPG, PNG ou WebP.")).toBeInTheDocument();

    const seis = Array.from({ length: 6 }, (_, i) => new File([PNG], `f${i}.png`, { type: "image/png" }));
    await act(() => user.upload(screen.getByLabelText(/escolher fotos/), seis));
    expect(await screen.findByText(/aceita até 5 fotos; 1 ficaram de fora/)).toBeInTheDocument();
    expect(await screen.findAllByRole("button", { name: /remover foto/ })).toHaveLength(5);
    expect(screen.queryByLabelText(/mais fotos/)).not.toBeInTheDocument();
  });
});
