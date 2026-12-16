# Controladoria — conferência de NFS-e

Aplicação estática da Controladoria, publicada em `../controladoria/` para o caminho `https://planoeplanoema.github.io/controle-materiais/controladoria/`.

## Acesso

O atalho e a rota exigem a sessão já usada pelo site Vila Ema em `localStorage` (`plano_session_auth_v2`) com perfil `admin`; os demais perfis voltam ao início do site. Para o administrador, a página também solicita a senha de acesso antes de abrir a conferência. O botão de retorno não encerra a sessão. Como a aplicação é estática, tanto o perfil como a senha são verificados no navegador: trata-se de um bloqueio visual, não de autenticação de segurança no servidor.

## Privacidade do print

O print escolhido é mantido como URL temporária de objeto no navegador e processado por Tesseract.js local. A aplicação não envia nem salva a imagem ou os campos extraídos em nuvem; ao sair ou recarregar a página, o print temporário e as alterações manuais são descartados. Os arquivos do mecanismo OCR e o idioma português são servidos pelo próprio GitHub Pages.

## Build

Com Node.js e pnpm instalados:

```sh
pnpm install --frozen-lockfile
pnpm build
```

O build gera a página estática no diretório `../controladoria/`, que é versionado junto com este código-fonte. O site Vila Ema permanece na raiz do repositório.
