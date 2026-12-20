set -eu
python3 regras.py
java -jar emulador.jar --host 127.0.0.1 --port 8176 --project_id demo-obras --rules laboratorio.rules >banco2.log 2>&1 &
pid=$!
trap 'kill "$pid" 2>/dev/null || true' EXIT
for i in $(seq 1 64); do if grep -q 'running' banco2.log;then break;fi;sleep 0.25;done
NO_PROXY=127.0.0.1 no_proxy=127.0.0.1 python3 testebanco.py >resultado.log 2>&1 || { tail -6 resultado.log | cut -c1-420; grep -E 'ERROR|evaluation|Error' banco2.log|tail -4 |cut -c1-210;exit 1; }
cat resultado.log
