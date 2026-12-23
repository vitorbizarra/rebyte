<p align="center">
  <img src="docs/art/header.svg" alt="Rebyte, com um guaxinim desenhado em texto segurando um bloco verde de zeros e uns" width="900">
</p>

<p align="center">
  <a href="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml"><img src="https://github.com/vitorbizarra/rebyte/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI"></a>
  <a href="https://github.com/vitorbizarra/rebyte/releases"><img src="https://img.shields.io/github/package-json/v/vitorbizarra/rebyte?label=vers%C3%A3o&color=72db99" alt="Versão"></a>
  <a href="LICENSE"><img src="https://img.shields.io/github/license/vitorbizarra/rebyte?label=licen%C3%A7a&color=72db99" alt="Licença: MIT"></a>
  <a href="#requisitos"><img src="https://img.shields.io/badge/Windows-10%20%7C%2011-58575b" alt="Windows 10, 11"></a>
  <a href="https://tauri.app"><img src="https://img.shields.io/badge/Tauri-2-58575b?logo=tauri" alt="Tauri 2"></a>
  <a href="https://www.rust-lang.org"><img src="https://img.shields.io/badge/Rust-1.95%2B-58575b?logo=rust" alt="Rust 1.95+"></a>
  <a href="https://react.dev"><img src="https://img.shields.io/badge/React-19-58575b?logo=react" alt="React 19"></a>
</p>

<p align="center"><a href="README.md">English</a> · <b>Português (Brasil)</b></p>

O Rebyte mostra o que o seu PC está fazendo e ajuda a fazer a limpeza, com uma interface
inspirada no terminal. Tudo roda no seu computador, sem conta e sem telemetria. Ele só usa
a internet para procurar atualizações no GitHub, quando você pede ou ativa isso em
**Settings**.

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

## Seguro por padrão

<img align="right" src="docs/art/asleep.svg" alt="" width="136">

- **Você confirma antes.** Nada é limpo e nenhum processo é encerrado sem isso.
- **Os arquivos vão para a Lixeira.** O Rebyte nunca apaga nada de vez. O espaço só é
  liberado quando você esvazia a Lixeira.
- **Lugares arriscados são recusados.** Em **Storage**, isso vale para discos inteiros,
  o Windows, programas instalados e pastas de usuário inteiras.
- **O Windows mantém o que precisa.** O Rebyte não encerra os processos de que ele depende.
- **Uma única configuração do sistema.** O Rebyte só altera se um aplicativo abre ou não
  com o Windows.

## Instalação

As versões publicadas ficam na [página de releases](https://github.com/vitorbizarra/rebyte/releases). O
instalador não tem certificado do Windows, então o Windows pode pedir uma confirmação antes
de abri-lo.

## Teclado

| Teclas | Ação |
|---|---|
| <kbd>Ctrl</kbd>+<kbd>K</kbd> | Paleta de comandos |
| <kbd>Ctrl</kbd>+<kbd>1</kbd> a <kbd>Ctrl</kbd>+<kbd>8</kbd> | Abrir uma tela |
| <kbd>←</kbd> <kbd>→</kbd> em um gráfico em foco | Ver cada leitura |
| Setas, <kbd>Enter</kbd> e <kbd>Backspace</kbd> no anel de armazenamento | Navegar, abrir uma pasta, voltar |

## Desenvolvimento

### Requisitos

- Windows 10 ou 11 com o WebView2 (já incluído no Windows 11)
- Node.js 22.12 ou mais recente
- Rust 1.95 ou mais recente, `x86_64-pc-windows-msvc`
- Visual Studio Build Tools com "Desenvolvimento para desktop com C++"

### Comandos

```sh
npm install            # uma vez
npm run tauri dev      # abre o aplicativo e recarrega a cada mudança
npm run tauri build    # gera o .exe e o instalador
```

O build cria `src-tauri/target/release/rebyte.exe` e um instalador em
`src-tauri/target/release/bundle/nsis/`.

Verificações:

```sh
npm run typecheck
npm test
npm run build
cd src-tauri
cargo fmt --check
cargo clippy --all-targets -- -D warnings
cargo test
```

`npm run readme-art` redesenha as imagens desta página a partir do código do aplicativo.
Precisa do Node.js 22.18 ou mais recente.

Veja [docs/architecture.md](docs/architecture.md) para o design e a escolha do backend, e
[docs/roadmap.md](docs/roadmap.md) para o roadmap (ambos em inglês).

### Publicar uma versão

1. Defina a nova `version` em `src-tauri/tauri.conf.json`, `src-tauri/Cargo.toml` e
   `package.json`, depois rode `npm install` e `cargo check` para atualizar os arquivos de
   lock.
2. Escreva as notas em `.github/release-notes/vX.Y.Z.md`.
3. Faça o merge na `main`, crie a tag e envie: `git tag vX.Y.Z && git push origin vX.Y.Z`.
4. O workflow de release gera o instalador e o anexa a um rascunho de release no GitHub.
   Quando o job `check-updater` passar, revise o rascunho e publique. Só então as cópias
   instaladas veem a atualização.

O workflow para se a tag não corresponder à versão do aplicativo, ou se faltarem as notas
ou as chaves de assinatura.

### Chave de assinatura das atualizações

As atualizações são assinadas. A chave pública fica em `plugins.updater.pubkey`, em
`src-tauri/tauri.conf.json`. A chave privada e a senha ficam nos secrets
`TAURI_SIGNING_PRIVATE_KEY` e `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` do repositório. Crie os
dois uma única vez, no Git Bash:

```sh
npx tauri signer generate -w "$HOME/.tauri/rebyte.key"
gh secret set TAURI_SIGNING_PRIVATE_KEY < "$HOME/.tauri/rebyte.key"
gh secret set TAURI_SIGNING_PRIVATE_KEY_PASSWORD
```

Guarde um backup de ambas. Sem elas, as cópias instaladas nunca mais poderão ser
atualizadas. Um build sem chave pública funciona normalmente, mas não se atualiza sozinho.

## Licença

[MIT](LICENSE). A fonte JetBrains Mono é distribuída sob a
[SIL Open Font License](src/assets/fonts/OFL.txt).
