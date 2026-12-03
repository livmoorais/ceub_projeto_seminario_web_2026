# desaPego · Seminário Web 2026

Projeto da disciplina **Desenvolvimento Web** do **CEUB**: o brechó online **desaPego**.

> **Versão definitiva:** o código apresentado na disciplina está no repositório do grupo,
> [mariaclarapma/Desa-Pego](https://github.com/mariaclarapma/Desa-Pego), e no ar em
> **https://desapego.onrender.com**. Lá estão os três serviços (contas em NestJS, catálogo e pedidos
> em Express), o PostgreSQL e o Supabase Storage, o pacote compartilhado `core`, os anúncios com
> simulador de ganhos, os testes e a CI.
>
> Este repositório guarda o **Documento de Arquitetura de Sistema Web** da disciplina e o
> protótipo inicial do site, que ficou para trás em relação ao projeto do grupo. O código daqui não
> recebe mais atualizações: para rodar ou avaliar o desaPego, use o repositório do grupo.

O desaPego é o projeto do nosso grupo e também é usado em outra disciplina. O repositório do
grupo, com requisitos, diagramas UML e issues, é o
[mariaclarapma/Desa-Pego](https://github.com/mariaclarapma/Desa-Pego). Aqui fica a parte de
Desenvolvimento Web:

| Pasta | O que tem |
| --- | --- |
| [`docs/`](docs/ARQUITETURA.md) | **Documento de Arquitetura de Sistema Web** (atividade da disciplina) |
| [`frontend/`](frontend/README.md) | site em **Next.js (React) + TypeScript + Tailwind**: Home da Clarice, vitrine, página da peça, sacola com reserva de 15 minutos, checkout e Pix simulado |
| [`backend/`](backend/README.md) | **catálogo** simulado com json-server e **serviço de contas** de verdade (cadastro, login e sessão com Argon2id, JWT e cookie httpOnly) |

## Como rodar o protótipo

As instruções abaixo valem para o protótipo deste repositório. Para a versão definitiva, siga o
[README do Desa-Pego](https://github.com/mariaclarapma/Desa-Pego#como-rodar-localmente).

Pré-requisito: **Node.js 22.13 ou mais novo** (`node -v` para conferir).

```bash
npm install      # instala as dependências do frontend e do backend
npm run dev      # sobe o catálogo (3001), o serviço de contas (3002) e o site (3000)
```

Abra **http://localhost:3000**.

| Comando (na raiz) | O que faz |
| --- | --- |
| `npm run dev` | sobe backend e frontend juntos |
| `npm run dev:frontend` / `npm run dev:backend` | sobe só um dos dois |
| `npm test` | testes do frontend e do backend (Vitest) |
| `npm run lint` / `npm run typecheck` | ESLint e checagem de tipos (frontend e backend) |
| `npm run build` | build de produção do frontend |
| `npm run reset-db` | volta o catálogo ao estado inicial (com o `npm run dev` parado) |
| `npm run reset-contas` | apaga todas as contas de teste (com o `npm run dev` parado) |

## Como testar uma compra

1. Na vitrine (`/catalogo`), busque ou filtre uma peça e abra a página dela.
2. **Colocar na sacola** reserva a peça por 15 minutos. Em outra aba, a mesma peça aparece como *reservada*.
3. Na sacola, **fechar com Pix**: o CEP preenche o endereço sozinho (ViaCEP) e o frete é fixo.
4. **Gerar Pix** cria o pedido aguardando pagamento, com QR Code e código copia-e-cola.
5. **Simular pagamento (demo)** faz o papel do webhook do Mercado Pago: o pedido fica pago e a peça sai da vitrine.

Nenhum pagamento real é feito.

## Acessibilidade

- **Modo claro e escuro:** botão de sol/lua no cabeçalho. Por padrão o site segue o tema do sistema.
- **Barra de acessibilidade** (lateral esquerda; no celular, canto inferior): Libras com o VLibras do governo
  federal, leitor de voz e opções visuais (tema, alto contraste e tamanho da fonte).
- Todas as combinações de cor passam no **WCAG 2.1 AA** nos três temas (claro, escuro e alto contraste).

Detalhes em [`frontend/README.md`](frontend/README.md#acessibilidade).

## Abrindo no Antigravity

1. No Antigravity, **File → Open Folder** e escolha a pasta do repositório (ou clone com
   **Clone Repository** usando `https://github.com/livmoorais/ceub_projeto_seminario_web_2026.git`).
2. Aceite instalar as extensões recomendadas (Tailwind CSS, ESLint e Vitest).
3. Para rodar: **Terminal → Run Build Task** (⇧⌘B) executa `npm run dev`.
4. O agente do Antigravity lê o [`AGENTS.md`](AGENTS.md) com as regras do projeto. No chat do agente,
   digite `/` para usar os workflows de [`.agents/workflows/`](.agents/workflows):
   - `/rodar-projeto`: instala as dependências e sobe backend e frontend;
   - `/nova-tela`: cria uma página nova seguindo o padrão do projeto;
   - `/entregar`: roda testes, lint e build e envia as alterações para o GitHub.

## Relação com o documento de arquitetura

A tabela compara o documento com o **protótipo deste repositório**. A versão definitiva já tem
contas em NestJS com PostgreSQL, fotos no Supabase Storage e simulador de ganhos; o que nela está
implementado e o que ficou só previsto está no
[README do Desa-Pego](https://github.com/mariaclarapma/Desa-Pego#tecnologias).

| Documento | Neste repositório |
| --- | --- |
| Next.js (React) com TypeScript, SSR/ISR | ✔ Home com ISR; vitrine e peça renderizadas no servidor a cada acesso |
| Tailwind CSS | ✔ com as cores do CEUB (roxo e lilás), em modo claro, escuro e alto contraste |
| Acessibilidade | ✔ barra de acessibilidade (VLibras, leitor de voz, contraste e fonte); contraste WCAG AA nos 3 temas |
| Zustand para o carrinho | ✔ `frontend/src/lib/sacola.ts` |
| Vitest + Testing Library | ✔ `npm test` |
| ADR-003: reserva de peça única com expiração de 15 min | ✔ reserva ao colocar na sacola; reserva vencida volta para a vitrine |
| Estoque e preço nunca vêm do cache no checkout | ✔ o checkout relê cada peça na API antes de criar o pedido |
| Backend NestJS + PostgreSQL + Redis | catálogo com json-server; contas com Express + SQLite, mesmo contrato REST previsto |
| Pagamento pelo Mercado Pago com webhook | Pix simulado, confirmado por um botão de demonstração |
| Frete pelo Melhor Envio | frete fixo, como no MVP do grupo |
| Login e cadastro (Argon2id, JWT + cookie httpOnly) | ✔ telas `/entrar`, `/cadastro` e `/conta`; serviço de contas em `backend/contas` (Express + SQLite no lugar de NestJS + PostgreSQL) |
| Perfis e 2FA no admin | ainda não implementados |

## Autoria

Projeto acadêmico do grupo desaPego, curso de Ciência da Computação do CEUB.
A Home, a identidade visual e os componentes base do frontend são da Clarice Nunes, e o histórico
do Git preserva a autoria de cada parte.
