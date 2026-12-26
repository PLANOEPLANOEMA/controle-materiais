# Validação isolada da 1.0.43

O site de desenvolvimento está em `web-kits-diario-43`. A compilação Android em `android-kits-diario-43` usa os mesmos sete arquivos da interface. A versão de instalação pública permanece na 1.0.42. O fluxo de compilação desta revisão só confere o pacote sem assinatura.

## Testes locais

Com Node, Java e Python disponíveis, defina `FIRESTORE_EMULATOR` com o caminho absoluto do JAR e execute `bash validacao43/verificar.sh`. Para as telas, instale também Playwright Python, as dependências fixadas por `npm ci --prefix android-ci/compatibilidade --ignore-scripts` e indique o executável Chromium em `CHROME`. O teste usa apenas o projeto fictício demo-obras na porta local 8188. O arquivo laboratorio.rules gerado é exclusivo do emulador.

## Integração das regras após autorização

- Incorporar os dois fragmentos no escopo de documentos da revisão vigente do Firestore, mantendo as outras proteções. Confirmar as rotas das obras e da coleção histórica da Vila Ema.
- Na criação de comprovantes de kit substituir a permissão antiga por `validarRecibo43(obraId, chave, request.resource.data)`. Manter restritas as atualizações ao estorno autorizado. Incluir `movimentoKit43(obraId)` como condição adicional de gravação em movimentacoes. Na coleção histórica usar o identificador interno vila-emma. Impedir a segunda rota para os mesmos comprovantes.
- Verificar as regras combinadas no emulador antes da ativação. Permissões sobrepostas são cumulativas. Clientes antigos sem destino definido devem ter a nova baixa recusada.
- A chave considera o cadastro do kit e a torre e pavimento informados. Baixas antigas com local em texto livre ficam no histórico, sem atribuição automática. Após estorno o registro do destino continua exigindo autorização para uma nova baixa.
- Os indicadores de supervisão usam apenas a projeção de situação, tipo, prioridade e versão. A autorização de kits exige o vínculo local de Administração. O Diário aceita até três anexos por anotação em seis blocos de 512 KiB no total, com conferência de integridade. A foto capturada é otimizada.
- Na liberação do aplicativo, atualizar somente então o instalador, a assinatura e o manifesto público. Validar câmera, gravação de documentos e atualização em aparelho Android.
