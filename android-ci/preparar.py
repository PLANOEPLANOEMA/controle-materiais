"""Prepara o APK de validação via Capacitor. Não acessa o banco."""
import base64, hashlib, json, re, shutil, sys
from pathlib import Path
origem=Path(__file__).resolve().parents[1]
destino=Path(sys.argv[1]).resolve()
web=destino/'www'
pasta='individual-v5'
app_id='com.plano.controlemateriais.piloto'
def ler(p): return p.read_text(encoding='utf-8')
def gravar(p,s): p.write_text(s,encoding='utf-8')
def mudar(s,a,b):
 if s.count(a)!=1: raise ValueError('Modelo divergente. Confira a versão de origem.')
 return s.replace(a,b)
def montar():
 (web/pasta).mkdir(parents=True,exist_ok=False)
 deps=json.loads(ler(origem/'package-lock.json'))['packages']
 for item,d in deps.items():
  if not item: continue
  if not d.get('resolved','').startswith('https://registry.npmjs.org/') or not d.get('integrity','').startswith('sha512-'):
   raise ValueError('Origem não verificada')
 for m in ('cli','android','core'):
  if deps['node_modules/@capacitor/'+m]['version']!='7.6.1': raise ValueError('Confira a versão do Capacitor.')
 for f in ['package.json','package-lock.json']: shutil.copyfile(origem/f,destino/f)
 for f in ['index.html','logo.png','manifest.json']: shutil.copyfile(origem/f,web/f)
 for f in ('acesso.js campo.js entrada.js eventos.js firebase-controle-usuarios.js gestao.js mobile.js operacao.js painel.js campo.css painel.css mobile.css icone-192.png icone-512.png').split():
  shutil.copyfile(origem/pasta/f,web/pasta/f)
 # Extrair somente os parâmetros públicos usados pelo SDK Web. Não executar o módulo legado.
 fb=ler(origem/'firebase-controle-usuarios.js')
 raw=re.search(r'const\s+firebaseConfig\s*=\s*\{([^{}]*)\}\s*;',fb).group(1)
 campos='apiKey authDomain projectId storageBucket messagingSenderId appId measurementId databaseURL'.split()
 opcoes={}
 for campo in campos:
  achado=re.search(r"""(?:^|[,\n])\s*["']?"""+campo+r"""["']?\s*:\s*["']([a-zA-Z0-9_.:/-]+)["']""",raw)
  if achado: opcoes[campo]=achado[1]
 if opcoes.get('projectId')!='planoeplano' or not all(opcoes.get(k) for k in ['apiKey','authDomain','appId']):
  raise RuntimeError('Verifique o projeto Firebase público do site.')
 gravar(web/pasta/'firebase-publico.js','export default '+json.dumps(opcoes)+';\n')
 gravar(destino/'capacitor.config.json',json.dumps(dict(appId=app_id,appName='Almoxarifado',webDir='www',server={'androidScheme':'https','hostname':'localhost','cleartext':False},android={'allowMixedContent':False,'webContentsDebuggingEnabled':False,'adjustMarginsForEdgeToEdge':'force'}),indent=2))
 gravar(web/pasta/'mobile.js',"""// Versão Android. Os controles de navegação e instalação do site não se aplicam aqui.
(()=>{
 const el=id=>document.getElementById(id);
 document.body.classList.add('capacitor');
 el('acesso-titulo').textContent='Almoxarifado';
 window.areaLogin='obra';
 for (const id of ['ir-painel','instalar','ajuda-app'])el(id).hidden=true;
 document.querySelector('#login-screen .linha-secundaria').hidden=true;
 el('criar').parentElement.style.gridTemplateColumns='1fr';
})();
""")
 s=ler(web/'index.html')
 scripts=re.findall(r'<script(?: type="module")?>([\s\S]*?)</script>',s)
 assert len(scripts)==3
 for js in scripts:
  assert "'sha256-"+base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()+"'" in s
 for f in web.rglob('*'):
  if f.suffix not in {'.html','.js','.css'}: continue
  if re.search(r'planejamento_rt|rt_dia_dia|PRIVATE KEY|@gmail\.com|Só a gerência aprova cadastros',ler(f),re.I):
   raise RuntimeError('Conteúdo não permitido em '+f.name)
 assert "languageCode='pt-BR'" in ler(web/pasta/'entrada.js')
 assert "'e014'?'vila-emma'" in ler(web/pasta/'gestao.js')
 print('Pacote web verificado. E014 e envio pt-BR incluídos.')
def android():
 app=destino/'android/app'
 gradle=app/'build.gradle'
 s=mudar(ler(gradle),'versionCode 1','versionCode 27')
 s=mudar(s,'versionName "1.0"','versionName "1.0.27"')
 assert app_id in s
 gravar(gradle,s)
 main=app/'src/main'
 f=main/'AndroidManifest.xml'
 gravar(f,mudar(ler(f),'android:allowBackup="true"','android:allowBackup="false" android:usesCleartextTraffic="false"'))
 for f in (main/'res').glob('mipmap-*/ic_launcher*.png'):
  shutil.copyfile(web/pasta/'icone-512.png',f)
 # Utilizar ícone da obra também nas versões com ícone adaptativo.
 for f in (main/'res').glob('mipmap-anydpi-v26/ic_launcher*.xml'):
  f.unlink()
 if not (main/'assets/public'/pasta/'entrada.js').is_file(): raise ValueError('Sincronize os arquivos do Capacitor.')
 print('Aplicativo Android 1.0.27 preparado.')
if __name__=='__main__':
 {'montar':montar,'android':android}[sys.argv[2]]()
