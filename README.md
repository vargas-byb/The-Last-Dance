<div align="center">

<img src="src/ui/assets/logo.png" alt="Logo do The Last Dance" width="140">

# The Last Dance

**Launcher de Minecraft Java da [byb](https://byb.dev.br)**: o launcher do servidor The Last Dance.

[![Versão](https://img.shields.io/github/v/release/vargas-byb/The-Last-Dance?label=vers%C3%A3o&color=b98cff)](../../releases)
![Plataformas](https://img.shields.io/badge/Windows%20%7C%20Linux-1a1129)
![Status](https://img.shields.io/badge/status-oficial-e9e3a6)

[**Baixar**](../../releases)

<img src="docs/tela.png" alt="Tela inicial do launcher" width="820">

</div>

## O que ele faz

- **Servidor:** Minecraft 26.4.1 com Fabric, com tela inicial própria e entrada em um clique
- **Mods:** mods, shaders e texturas do [Modrinth](https://modrinth.com), com atualização em um clique
- **Contas:** Microsoft ou local
- **Mídias:** feed de fotos entre jogadores, com curtidas e comentários
- **Skins:** PNG próprio, Steve, Alex e capas da conta Microsoft
- **Temas:** Roxo, Preto, Branco, Rosa, Azul, Amarelo, Vermelho e Verde
- **Cosméticos:** capas exclusivas e logo no nome para quem joga pelo launcher
- **Conforto:** Java oficial automático e aviso de atualização

## Como instalar

| Sistema | Arquivo em [Releases](../../releases) |
|---|---|
| Windows (instalador, recomendado) | `TheLastDance-Setup-*.exe` |
| Windows (sem instalar) | `TheLastDance-Portable-*.exe` |
| Linux | `TheLastDance-*.AppImage` |

O app não é assinado. Se o Windows mostrar "O Windows protegeu o computador", clique em **Mais informações → Executar assim mesmo**.

## Tecnologias

| Tecnologia | Uso |
|---|---|
| JavaScript (Node.js) | Instalação e abertura do jogo, mods e contas |
| HTML e CSS | Interface, sem framework |
| [Electron](https://www.electronjs.org) | Aplicativo de desktop |
| [skinview3d](https://github.com/bs-community/skinview3d) | Skin em 3D |
| [adm-zip](https://github.com/cthackers/adm-zip) | Leitura de modpacks e instaladores |
| GitHub Actions | Testes e publicação das versões |

## Desenvolvimento

```bash
npm ci            # instala as dependências
npm start         # abre o launcher
npm run dist      # gera o instalador
node test/smoke.js fabric   # instala e abre o jogo
```

```
src/
├── main.js      processo principal do Electron
├── preload.js   ponte entre o app e a interface
├── core/        jogo, loaders, mods, contas e atualização
└── ui/          telas, temas e imagens
test/            teste que abre o Minecraft de verdade
```

---

A conta local joga offline e em servidores com `online-mode=false`; não substitui a compra do Minecraft.
Projeto sem ligação com a Mojang ou a Microsoft.

