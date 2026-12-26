"""Prepara o APK de produção via Capacitor. Não acessa o banco."""
import base64, hashlib, json, re, shutil, sys
from pathlib import Path
origem=Path(__file__).resolve().parents[1]
destino=Path(sys.argv[1]).resolve()
web=destino/'www'
pasta='individual-v5'
app_id='com.plano.controlemateriais.obras'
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
 for f in ('obra43.js obra43.css qr-lib.js etiquetas.js etiquetas.css lotes.js validade.js aditivos.css aditivos.js acesso.js campo.js entrada.js eventos.js firebase-controle-usuarios.js gestao.js mobile.js operacao.js relatorio.js consulta.js planilha.js painel.js campo.css painel.css mobile.css icone-192.png icone-512.png').split():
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
 gravar(destino/'capacitor.config.json',json.dumps(dict(appId=app_id,appName='Plano e Plano Obras',webDir='www',server={'androidScheme':'https','hostname':'localhost','cleartext':False},android={'allowMixedContent':False,'webContentsDebuggingEnabled':False,'adjustMarginsForEdgeToEdge':'disable'}),indent=2))
 gravar(web/pasta/'mobile.js',"""// Navegação do aplicativo Android.
(()=>{
 const el=id=>document.getElementById(id);
 document.body.classList.add('capacitor');
 window.areaLogin=location.hash==='#painel-geral'?'painel':'obra';
 if(window.areaLogin==='painel'){
   el('acesso-titulo').textContent='Painel Geral';
   el('criar').hidden=true;
 }
 for(const id of ['ir-painel','instalar','ajuda-app'])el(id).hidden=true;
 document.querySelector('#login-screen .linha-secundaria').hidden=true;
 el('criar').parentElement.style.gridTemplateColumns='1fr';
 const inicio=document.createElement('a');
 inicio.textContent='‹  Início';
 inicio.href='./index.html';
 inicio.className='ir-inicio';
 el('acesso-titulo').parentElement.prepend(inicio);
 // Não reapresentar dados de sessão se o Android restaurar a página.
 // A tela já foi redimensionada pelo Android. Não descontar outra vez a altura do teclado.
 let largura=innerWidth,altura=innerHeight,posterior=0;
 const focado=()=>{
   let e=document.activeElement;
   while(e?.shadowRoot?.activeElement)e=e.shadowRoot.activeElement;
   return e?.matches('textarea,input:not([type=checkbox]):not([type=radio]),[contenteditable=true]')?e:null;
 };
 const ajustar=()=>{
   if(innerWidth!==largura){largura=innerWidth;altura=innerHeight}
   altura=Math.max(altura,innerHeight);
   const pequeno=altura-innerHeight>90;
   document.documentElement.classList.toggle('teclado-aberto',pequeno);
   clearTimeout(posterior);
   if(pequeno)posterior=setTimeout(()=>{
     const campo=focado();if(!campo||!campo.isConnected)return;
     campo.scrollIntoView({block:'center',inline:'nearest',behavior:'auto'});
   },85);
 };
 window.addEventListener('resize',ajustar);
 document.addEventListener('focusin',ajustar);
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
})();
""")
 gravar(web/pasta/'mobile.css',ler(web/pasta/'mobile.css')+"""
#login-screen a.ir-inicio{color:#14568e;justify-content:flex-start;margin:-7px 0 4px;font-weight:600;text-decoration:none}
#login-screen .login-signature{display:none}
#login-screen #acesso-titulo{margin-bottom:1rem}
#login-screen input{min-height:46px}
#login-screen #enviar{min-height:50px}
""")
 s=ler(web/'index.html')
 scripts=re.findall(r'<script(?: type="module")?>([\s\S]*?)</script>',s)
 assert len(scripts)==3
 for js in scripts:
  assert "'sha256-"+base64.b64encode(hashlib.sha256(js.encode()).digest()).decode()+"'" in s
 (web/'index.html').rename(web/'obra.html')
 for nome in ['inicio.html','inicio.css']:
  shutil.copyfile(origem/'android-ci'/nome,web/('index.html' if nome=='inicio.html' else nome))
 # Módulo fiscal aprovado com autenticação separada e recursos locais de PDF e OCR.
 shutil.copyfile(origem/'acesso.js',web/'acesso.js')
 shutil.copyfile(origem/pasta/'fiscal.js',web/pasta/'fiscal.js')
 assert "perfil.controladoria === true && perfil.geral === true" in ler(web/pasta/'fiscal.js')
 fiscal=web/'controladoria'
 fiscal.mkdir()
 for nome in ['index.html','assets/index-BAt7rpWC.js','assets/index-DsiNLgzQ.css','assets/pdf-B75MOh95.js',
              'assets/pdf.worker.min-DNwwgF5p.js','assets/pdf.worker.min-iDqQPrd3.mjs','assets/planoeplano-logo.png',
              'assets/nfse-exemplo.png','ocr/worker.min.js','ocr/lang/por.traineddata.gz',
              'ocr/core/tesseract-core-lstm.wasm.js','ocr/core/tesseract-core-simd-lstm.wasm.js',
              'ocr/core/tesseract-core-simd.wasm.js','ocr/core/tesseract-core.wasm.js']:
  alvo=fiscal/nome
  alvo.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(origem/'controladoria'/nome,alvo)
 for f in [fiscal/'index.html',*list((fiscal/'assets').glob('*.js'))]:
  gravar(f,ler(f).replace('/controle-materiais/','/').replace('Voltar para o login da Vila Ema','Voltar ao início').replace('pdf.worker.min-iDqQPrd3.mjs','pdf.worker.min-iDqQPrd3.js'))
 # O aapt descompacta recursos .gz durante o empacotamento. Nome e leitor devem corresponder.
 import gzip
 modelo=fiscal/'ocr/lang/por.traineddata.gz'
 aberto=modelo.with_suffix('')
 aberto.write_bytes(gzip.decompress(modelo.read_bytes()))
 modelo.unlink()
 script=fiscal/'assets/index-BAt7rpWC.js'
 gravar(script,mudar(ler(script),'ocr/lang`,gzip:!0','ocr/lang`,gzip:!1'))
 (fiscal/'assets/pdf.worker.min-iDqQPrd3.mjs').rename(fiscal/'assets/pdf.worker.min-iDqQPrd3.js')
 assert 'await acessoFiscal.entrar("controladoria"' in ler(fiscal/'assets/index-BAt7rpWC.js')
 assert not re.search(r'localStorage|sessionStorage',ler(fiscal/'assets/index-BAt7rpWC.js'))
 for f in web.rglob('*'):
  if f.suffix not in {'.html','.js','.css'}: continue
  if re.search(r'planejamento_rt|rt_dia_dia|PRIVATE KEY|@gmail\.com|Só a gerência aprova cadastros',ler(f),re.I):
   raise RuntimeError('Conteúdo não permitido em '+f.name)
 assert "languageCode='pt-BR'" in ler(web/pasta/'entrada.js')
 assert "'e014'?'vila-emma'" in ler(web/pasta/'gestao.js')
 import subprocess
 subprocess.run(['node',str(origem/'android-ci/compatibilidade/empacotar.cjs'),str(web)],check=True)
 print('Pacote web verificado. E014 e envio pt-BR incluídos.')
def android():
 app=destino/'android/app'
 gradle=app/'build.gradle'
 s=mudar(ler(gradle),'versionCode 1','versionCode 44')
 s=mudar(s,'versionName "1.0"','versionName "1.0.44"')
 assert app_id in s
 gravar(gradle,s)
 main=app/'src/main'
 src=main/'java'/app_id.replace('.','/')
 shutil.copyfile(origem/'android-ci/RelatorioPDF.java',src/'RelatorioPDF.java')
 for nome in ['Atualizacao.java','ResultadoInstalacao.java']:
  shutil.copyfile(origem/'android-ci'/nome,src/nome)
 gravar(src/'MainActivity.java','package '+app_id+''';

import android.os.Bundle;
import android.view.View;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    private Atualizacao atualizacao;
    @Override public void onStart(){super.onStart();atualizacao.iniciar();}
    @Override public void onStop(){atualizacao.pausar();super.onStop();}
    @Override public void onDestroy(){atualizacao.destruir();super.onDestroy();}
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(RelatorioPDF.class);
        super.onCreate(savedInstanceState);
        atualizacao=new Atualizacao(this);
        // A área útil exclui a união das barras de sistema, recorte e teclado.
        // A WebView recebe a altura restante e recompõe até os diálogos fixos.
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        View content = findViewById(android.R.id.content);
        ViewCompat.setOnApplyWindowInsetsListener(content, (view, window) -> {
            Insets safe = window.getInsets(WindowInsetsCompat.Type.ime()
                    | WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout());
            view.setPadding(safe.left, safe.top, safe.right, safe.bottom);
            return WindowInsetsCompat.CONSUMED;
        });
        ViewCompat.requestApplyInsets(content);
    }
}
''')
 strings=main/'res/values/strings.xml'
 gravar(strings,ler(strings).replace('>Plano e Plano<','>Plano&amp;Plano<'))
 f=main/'AndroidManifest.xml'
 manifest=mudar(ler(f),'android:name=".MainActivity"','android:name=".MainActivity" android:windowSoftInputMode="adjustResize"')
 manifest=mudar(manifest,'</manifest>','<uses-permission android:name="android.permission.CAMERA"/><uses-feature android:name="android.hardware.camera" android:required="false"/><uses-permission android:name="android.permission.REQUEST_INSTALL_PACKAGES" /></manifest>')
 manifest=mudar(manifest,'</application>','<receiver android:name=".ResultadoInstalacao" android:exported="false" /></application>')
 gravar(f,mudar(manifest,'android:allowBackup="true"','android:allowBackup="false" android:usesCleartextTraffic="false"'))
 for f in (main/'res').glob('mipmap-*/ic_launcher*.png'):
  shutil.copyfile(web/pasta/'icone-512.png',f)
 # Utilizar ícone da obra também nas versões com ícone adaptativo.
 for f in (main/'res').glob('mipmap-anydpi-v26/ic_launcher*.xml'):
  f.unlink()
 if not (main/'assets/public'/pasta/'entrada.js').is_file(): raise ValueError('Sincronize os arquivos do Capacitor.')
 print('Aplicativo Android 1.0.44 preparado.')
if __name__=='__main__':
 {'montar':montar,'android':android}[sys.argv[2]]()
