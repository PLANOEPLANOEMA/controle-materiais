# Controladoria — conferência de NFS-e

Aplicação estática da Controladoria, publicada em `../controladoria/` para o caminho `https://planoeplanoema.github.io/controle-materiais/controladoria/`.

## Acesso

A tela inicial oferece duas entradas: o formulário original para o site Vila Ema e um atalho para o login próprio da Controladoria. A Controladoria não exige uma sessão prévia da Vila Ema; suas credenciais são verificadas no navegador. O botão de retorno leva ao login da Vila Ema. Como a aplicação é estática, o login da Controladoria é somente um bloqueio visual, não autenticação de segurança no servidor.

## Privacidade do print

O print escolhido é mantido como URL temporária de objeto no navegador e processado por Tesseract.js local. A aplicação não envia nem salva a imagem ou os campos extraídos em nuvem; ao sair ou recarregar a página, o print temporário e as alterações manuais são descartados. Os arquivos do mecanismo OCR e o idioma português são servidos pelo próprio GitHub Pages.

## Build

Com Node.js e pnpm instalados:

```sh
pnpm install --frozen-lockfile
pnpm build
```

O build gera a página estática no diretório `../controladoria/`, que é versionado junto com este código-fonte. O site Vila Ema permanece na raiz do repositório.
