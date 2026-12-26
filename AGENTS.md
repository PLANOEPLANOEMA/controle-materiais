# Publicação do Controle de Materiais

Cada atualização do site exige uma atualização correspondente do aplicativo Android. Isso inclui mudanças visuais, de navegação, correções e funcionalidades.

1. Prepare a versão seguinte com código Android crescente e atualize o link e o texto de instalação em `index.html` antes de compilar.
2. Compile o aplicativo a partir dos mesmos arquivos que serão publicados. Use a receita da branch `compilar-diario-44` como referência. O fluxo grava em `assets/public/versao-site.txt` a identificação dos arquivos do site antes do empacotamento. Mantenha o cálculo em sincronia com `.github/workflows/site-android.yml`.
3. Teste a mudança tanto no navegador quanto no conteúdo do APK. Confira os perfis afetados, a assinatura e o caminho de atualização pelo app.
4. Assine o APK e o manifesto de atualização em ambiente privado. Nunca envie a chave ou a senha ao repositório, aos logs ou a um executor remoto.
5. Publique o site, o APK assinado e `downloads/versao-android.txt` na mesma entrega. Aguarde a verificação de sincronização antes de integrar. Se houver falha ou impedimento na entrega Android, informe o bloqueio e mantenha a versão estável.
6. Confirme o deploy do Pages e a versão oferecida no site e no manifesto. Informe se o teste em aparelho físico ficou pendente.

A verificação do GitHub sinaliza divergências. A instalação no aparelho continua sujeita à confirmação no Android.
