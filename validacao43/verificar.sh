#!/usr/bin/env bash
# Execução local exclusiva com dados sintéticos em demo-obras.
set -eu
: "${FIRESTORE_EMULATOR:?Informe o caminho absoluto do emulador Firestore}"
cd "$(dirname "$0")"
node casos.cjs
export PROJETO="$(cd .. && pwd)"
if [ -n "${CHROME:-}" ] && [ -z "${ANDROID_WWW:-}" ]; then
  pasta="$(mktemp -d)"
  python3 ../android-ci/preparar.py "$pasta" montar
  export ANDROID_WWW="$pasta/www"
fi
python3 - <<'PY'
from pathlib import Path
p=Path("laboratorio.rules")
p.write_text("""rules_version = '2';
service cloud.firestore {
 match /databases/{database}/documents {
"""+Path('kits.rules').read_text()+Path('diario.rules').read_text()+"""
 match /acessos/{uid} { allow get: if request.auth.uid==uid; }
 match /obras/{o} { allow get: if ativa43(o); }
 match /controle/{chave} {
  allow get: if operador43('vila-emma');
  allow create, update: if operador43('vila-emma') && (chave=='materiais' || (chave=='movimentacoes' && movimentoKit43('vila-emma')));
  allow create: if chave.matches('baixa_kit_.*') && validarRecibo43('vila-emma',chave,request.resource.data);
 }
 match /obras/{o}/controle/{chave} {
  allow get: if operador43(o);
  allow create, update: if o!='vila-emma' && operador43(o) && (chave=='materiais' || (chave=='movimentacoes' && movimentoKit43(o)));
  allow create: if o!='vila-emma' && chave.matches('baixa_kit_.*') && validarRecibo43(o,chave,request.resource.data);
 }
 }
}
""")
PY
java -jar "$FIRESTORE_EMULATOR" --host 127.0.0.1 --port 8188 --project_id demo-obras --rules laboratorio.rules >tela-banco.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in $(seq 1 80); do if grep -q 'running' tela-banco.log;then break;fi;sleep 0.25;done
export NO_PROXY=127.0.0.1 no_proxy=127.0.0.1
grep -q running tela-banco.log
python3 simula.py
if [ -n "${CHROME:-}" ]; then python3 telas.py; fi
