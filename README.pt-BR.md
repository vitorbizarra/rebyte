<p align="center">
  <img src="docs/art/header.svg" alt="Rebyte, com um guaxinim desenhado em texto segurando um bloco verde de zeros e uns" width="900">
</p>

<p align="center">
  <a href="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml"><img src="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/vitorbizarra/rebyte/releases"><img src="https://img.shields.io/github/package-json/v/vitorbizarra/rebyte?label=vers%C3%A3o&color=72db99" alt="Versão"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/vitorbizarra/rebyte?label=licen%C3%A7a&color=72db99" alt="Licença: MIT"></a>
  <a href="#instalação"><img src="https://img.shields.io/badge/Windows-10%20%7C%2011-58575b" alt="Windows 10, 11"></a>
  <a href="https://tauri.app"><img src="https://img.shields.io/badge/Tauri-2-58575b?logo=tauri" alt="Tauri 2"></a>
  <a href="https://www.rust-lang.org"><img src="https://img.shields.io/badge/Rust-1.95%2B-58575b?logo=rust" alt="Rust 1.95+"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-58575b?logo=react" alt="React 19"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>Português (Brasil)</b></p>

<p align="center">
  <a href="#o-que-ele-faz">Recursos</a> ·
  <a href="#por-dentro">Telas</a> ·
  <a href="#seguro-por-padrão">Segurança</a> ·
  <a href="#instalação">Instalação</a> ·
  <a href="#perguntas">Perguntas</a> ·
  <a href="#desenvolvimento">Desenvolvimento</a>
</p>

**Veja o que o seu PC está fazendo, descubra o que ocupa espaço e limpe sem medo.** O
Rebyte é um utilitário pequeno e de código aberto para Windows, com uma interface inspirada
no terminal. Tudo roda no seu computador, sem conta e sem telemetria.

<p align="center">
  <img src="docs/screenshots/storage.png" alt="A tela Storage: um anel com as pastas de C:\Windows e os tamanhos ao lado" width="900">
</p>

O aplicativo está em inglês, por isso os nomes das telas aparecem assim aqui.

## O que ele faz

| | Tela | O que você pode fazer |
|---|---|---|
| <img src="docs/art/watching.svg" alt="" width="136"> | **Overview** | Ver CPU, memória e discos ao vivo, e quanto espaço uma varredura pode recuperar |
| <img src="docs/art/digging.svg" alt="" width="136"> | **Cleaner** | Encontrar arquivos temporários antigos, caches de navegador e de vídeo e relatórios de erro, e escolher o que sai |
| <img src="docs/art/memory.svg" alt="" width="136"> | **Memory** | Acompanhar o uso de memória e ver quais processos consomem mais |
| <img src="docs/art/carrying.svg" alt="" width="136"> | **Storage** | Explorar em um anel o que ocupa um disco ou pasta, abrir um terminal ali ou limpar a pasta |
| <img src="docs/art/searching.svg" alt="" width="136"> | **Processes** | Buscar, ordenar e ver detalhes. Encerrar um processo, depois que você confirma |
| <img src="docs/art/waking.svg" alt="" width="136"> | **Startup** | Ver quais aplicativos abrem com o Windows e ativar ou desativar cada um |
| <img src="docs/art/fixing.svg" alt="" width="136"> | **Settings** | Escolher a frequência das leituras e procurar novas versões |

O guaxinim também mora no aplicativo. Ele trabalha mais rápido quando o Rebyte está
ocupado e fica parado se você desativou as animações no Windows.

## Por dentro

| **Overview** | **Cleaner** |
|---|---|
| <img src="docs/screenshots/overview.png" alt="Gráficos de CPU e memória, discos e estado do sistema"> | <img src="docs/screenshots/cleaner.png" alt="158 MB de caches encontrados, por categoria, aguardando confirmação"> |
| **Processes** | **About** |
| <img src="docs/screenshots/processes.png" alt="Processos em execução com ícones, CPU e memória"> | <img src="docs/screenshots/about.png" alt="O guaxinim desenhado em texto ao lado do nome Rebyte"> |

## Seguro por padrão

<img align="right" src="docs/art/asleep.svg" alt="" width="136">

- **Você confirma antes.** Nada é limpo e nenhum processo é encerrado sem isso.
- **Os arquivos vão para a Lixeira.** O Rebyte nunca apaga nada de vez, então dá para
  restaurar o que fizer falta.
- **Lugares arriscados são recusados.** Em **Storage**, isso vale para discos inteiros,
  o Windows, programas instalados e pastas de usuário inteiras.
- **O Windows mantém o que precisa.** O Rebyte não encerra os processos de que ele depende.
- **Uma única configuração do sistema.** O Rebyte só altera se um aplicativo abre ou não
  com o Windows.

## Instalação

1. Baixe `Rebyte_x.y.z_x64-setup.exe` na [página de releases](https://github.com/vitorbizarra/rebyte/releases).
2. Abra o arquivo. O instalador não tem certificado do Windows, então o Windows pode pedir
   uma confirmação.
3. Para atualizar depois, abra **Settings** e escolha **Check for updates**. As
   atualizações são assinadas, e o Rebyte recusa as que não forem.

Funciona no Windows 10 e 11, 64 bits. Precisa do WebView2, que já vem no Windows 11.

## Perguntas

<details>
<summary><b>Precisa de permissão de administrador?</b></summary>
<br>

Não. Sem ela, o Rebyte deixa algumas pastas fora da varredura e avisa quantas foram. Ele também não vê o caminho de alguns processos do Windows nem altera aplicativos que iniciam para todos os usuários.

</details>

<details>
<summary><b>Fiz a limpeza, mas o espaço livre não mudou. Por quê?</b></summary>
<br>

Os arquivos estão na Lixeira. O Windows libera o espaço quando você a esvazia, e o Cleaner tem um botão para abri-la.

</details>

<details>
<summary><b>Por que o Cleaner pulou o meu navegador?</b></summary>
<br>

Porque ele está aberto. Feche o navegador e faça outra varredura para incluir o cache. Logins, histórico e senhas nunca são tocados.

</details>

<details>
<summary><b>Ele usa a internet?</b></summary>
<br>

Só para procurar atualizações no GitHub, quando você pede ou se ativar <b>Check when Rebyte opens</b> em Settings. Isso vem desativado.

</details>

<details>
<summary><b>Ele vai deixar o PC mais lento?</b></summary>
<br>

Ele foi feito para não deixar. As leituras param com a janela minimizada, e a lista de processos só é lida enquanto uma tela a mostra.

</details>

## Teclado

| Teclas | Ação |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Paleta de comandos |
| <kbd>Ctrl</kbd>+<kbd>1</kbd> a <kbd>Ctrl</kbd>+<kbd>8</kbd> | Abrir uma tela |
| <kbd>←</kbd> <kbd>→</kbd> em um gráfico em foco | Ver cada leitura |
| Setas, <kbd>Enter</kbd> e <kbd>Backspace</kbd> no anel de armazenamento | Navegar, abrir uma pasta, voltar |

## Desenvolvimento

```mermaid
flowchart LR
  ui["Interface<br>React, TypeScript"] <-->|chamadas tipadas| cmd["Comandos<br>Rust, Tauri 2"]
  cmd --> svc["Serviços<br>Rust"]
  svc --> win["Windows"]
  cmd -.->|só atualizações| gh["GitHub Releases"]
```

Você precisa do Windows 10 ou 11, Node.js 22.12, Rust 1.95 (`x86_64-pc-windows-msvc`) e
Visual Studio Build Tools com "Desenvolvimento para desktop com C++". Versões mais recentes
também funcionam.

```sh
git clone https://github.com/vitorbizarra/rebyte.git
cd rebyte
npm install
npm run tauri dev      # abre o aplicativo e recarrega a cada mudança
npm run tauri build    # gera o .exe e o instalador
```

<details>
<summary><b>Verificações antes de um commit</b></summary>
<br>

```sh
npm run typecheck
npm test
npm run build
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

</details>

| Documento (em inglês) | Sobre |
|---|---|
| [Architecture](docs/architecture.md) | Camadas, comandos, regras de segurança e por que Rust |
| [Roadmap](docs/roadmap.md) | O que está pronto e o que foi planejado |
| [Releasing](docs/releasing.md) | Como publicar uma versão, e a chave de assinatura |

`npm run readme-art` redesenha os guaxinins desta página a partir do código do aplicativo.
Precisa do Node.js 22.18.

## Licença

[MIT](LICENSE). A fonte JetBrains Mono é distribuída sob a
[SIL Open Font License](src/assets/fonts/OFL.txt).
