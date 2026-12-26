from base import *
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from urllib.parse import urlparse
import os,mimetypes,sys
proj=Path(os.environ['PROJETO']).resolve()
www=Path(os.environ['ANDROID_WWW']).resolve()
sdk=proj/'android-ci/compatibilidade/versoes'
host='http://127.0.0.1:8188'
site=proj/'individual-v5'
fb=(site/'firebase-controle-usuarios.js').read_text().split('\n',1)[1]
fb=fb.replace('https://www.gstatic.com/firebasejs/10.12.4/','/sdk/').replace('serverTimestamp, getDocFromServer,','connectFirestoreEmulator, serverTimestamp, getDocFromServer,')
fb="""import { initializeApp } from '/sdk/firebase-app.js';
const app=initializeApp({projectId:'demo-obras',apiKey:'demo'}),atual=()=>window.sessao,confirmarAdmin=()=>false;
"""+fb.replace('const db = getFirestore(app);',"""const db=getFirestore(app);
connectFirestoreEmulator(db,'127.0.0.1',8188,{mockUserToken:window.testeLocal});""")
gestao=(site/'gestao.js').read_text()
indicadores=gestao[gestao.index('// O resumo não dá ao supervisor'):gestao.index('if(rec?.versao!==1',gestao.index('// O resumo não dá ao supervisor'))]
fb+='\nexport async function painelSimulado(id){const obra={};'+indicadores+';return obra.diario;}'
m=dict(id=1,nome='Cimento',quantidade=80,grupos=[])
kit=dict(id='kit_01',nome='Kit piso',updatedAt='t',itens=[dict(materialId=1,quantidade=5)])
gravar('obras/gama',{'ativo':True})
gravar('obras/gama/controle/kits_materiais',{'kits':[kit]})
gravar('obras/gama/controle/materiais',dict(materiais=[m],updatedAt=10))
gravar('obras/gama/controle/movimentacoes',dict(materiais=[m],materiaisUpdatedAt=10,movimentacoes=[]))
def tela(uid,role,w,apk):
 data=www if apk else proj
 t=browser.new_page(viewport={'width':w,'height':820},bypass_csp=True)
 t.set_default_timeout(7000)
 def rota(r):
  u=urlparse(r.request.url)
  if u.hostname!='127.0.0.1' or u.port!=8188:return r.abort()
  if u.path.startswith(('/v1/','/google.firestore.v1.Firestore/')):return r.continue_()
  if u.path=='/lab.js':return r.fulfill(body=fb,content_type='text/javascript')
  if u.path.startswith('/sdk/'):
   return r.fulfill(body=(sdk/Path(u.path).name).read_text().replace('https://www.gstatic.com/firebasejs/10.12.4/','/sdk/'),content_type='text/javascript')
  a=data/u.path.lstrip('/')
  if not a.is_file() or a.name in ['servicos.js','firebase-publico.js','firebase-controle-usuarios.js']:return r.abort()
  return r.fulfill(path=str(a),content_type=mimetypes.guess_type(str(a))[0] or 'text/plain')
 t.route('**/*',rota)
 t.on('pageerror',lambda e:erros.append(str(e)[:100]))
 t.on('dialog',lambda d:d.accept())
 t.on('console',lambda e:print('erro local',e.text[:160]) if 'permission-denied' in e.text or 'Firestore (' in e.text else None)
 t.goto(host+('/obra.html' if apk else '/index.html'))
 gravar('acessos/'+uid,dict(ativo=True,nome=uid,email=uid+'@teste.invalid',obras={'gama':role}))
 t.evaluate("""async ({uid,role,token,m,kit})=>{
   window.testeLocal=token;
   window.sessao={area:'obra',role:role==='supervisor'?'admin':role,supervisao:role==='supervisor',obra:'gama',uid,nome:uid,obraNome:'Obra fictícia'};
   window.acessoSeguro={atual:()=>sessao};window.msgs=[];app.mostrarAlerta=(s)=>msgs.push(s);
   window.__fb=await import('/lab.js');
   document.body.classList.add('autorizado');document.body.dataset.role=sessao.role;
   document.querySelector('#login-screen').classList.add('hidden');
   for(const x of ['main','header','#materiais-obra'])document.querySelector(x).style.display='block';
   appMateriais.materiais=[m];appMateriais.movimentacoes=[];appMateriais.kitsMateriais=[kit];
   appMateriais.renderizarMateriais([m]);auth.aplicarPermissoes(sessao);
   campoAtivar(sessao,auth,app,{getItem:()=>null});Etiquetas.ativar(sessao,auth);ObraCampo.ativar(sessao);
  }""",dict(uid=uid,role=role,token=user(uid),m=m,kit=kit))
 assert t.locator('#pp-kits-pedidos').is_visible()==(role=='admin')
 assert t.locator('#pp-diario').is_visible()==(role in ['admin','almoxarife'])
 return t
def conferir(t):
 assert t.evaluate("Array.from(document.querySelectorAll('dialog[open],dialog[open] form')).every(x=>x.scrollWidth<=x.clientWidth+2)")
def pedido(t):
 t.evaluate("appMateriais.abrirModalBaixaKit('kit_01')")
 q=t.locator
 q('#baixaKitTorre').fill('Torre A');q('#baixaKitPiso').fill('03º andar')
 q('#baixaKitResponsavel').fill('Equipe')
 t.evaluate("ObraCampo.verificar()")
 print('Kit',q('#pp-local-kit').inner_text()[:125])
def diario(t,adm):
 q=t.locator
 q('#pp-diario').click();q('[data-novo]').click()
 f=q('.pp-d-form')
 f.locator('[name=titulo]').fill('Entrega de teste')
 f.locator('[name=tipo]').select_option(label='Pendência')
 f.locator('[name=categoria]').fill('Recebimento')
 f.locator('[name=prioridade]').select_option(label='Urgente')
 f.locator('[name=texto]').fill('Aguardando conferência <img onerror=alert(1)>')
 f.locator('summary').click()
 for campo,dado in [('fornecedor','Teste'),('nf','12345'),('pedido','P-1'),('material','Cimento')]:
  f.locator('[name='+campo+']').fill(dado)
 f.locator('[name=foto]').set_input_files(str(proj/'logo.png'))
 f.locator('[name=arquivos]').set_input_files([dict(name='Relacao.pdf',mimeType='application/pdf',buffer=b'%PDF-1.4\n'+b'A'*540000),dict(name='Email.eml',mimeType='message/rfc822',buffer=b'From: simulacao@teste.invalid\r\nSubject: Entrega\r\n\r\nExemplo')])
 conferir(t);f.locator('[type=submit]').click()
 q('[data-linha]').first.wait_for();conferir(t)
 q('input[name=busca]').fill('semtexto');assert q('[data-linha]').count()==0
 q('input[name=busca]').fill('12345');assert q('[data-linha]').count()==1
 q('.pp-d-filtros summary').click()
 q('select[name=situacao]').select_option(label='Resolvido');assert q('[data-linha]').count()==0
 q('[data-limpar]').click();q('[data-linha]').first.click()
 q('.pp-d-nota').wait_for()
 assert q('.pp-d-nota img').count()==0 and 'onerror' in q('.pp-d-nota').inner_text()
 q('.pp-d-nota button').first.click();q('.pp-d-nota img').wait_for()
 assert t.evaluate("document.querySelector('.pp-d-nota img').complete")
 q('.pp-fechar').click()
 q=adm.locator
 q('#pp-diario').click();q('[data-linha]').first.click();q('.pp-d-nota').wait_for()
 with adm.expect_download() as doc:q('.pp-d-nota button').nth(1).click()
 assert doc.value.path().stat().st_size==540009
 q('[data-anotar]').click();q('.pp-d-form [name=texto]').fill('Conferido.');q('.pp-d-form [name=situacao]').select_option(label='Resolvido')
 q('.pp-d-form [type=submit]').click();q('[data-linha]').first.click()
 expect(q('.pp-d-nota')).to_have_count(2);conferir(adm)
 assert 'Conferido.' in q('.pp-d-nota').last.inner_text()
 q('.pp-fechar').click()
 print('OK câmera simulada, PDF, EML, pesquisa, vínculo, filtros, download, autoria e histórico cruzado Android/site')
def regularizar(t):
 q=t.locator
 q('[data-regularizar]').first.click()
 d=q('#pp-regularizar')
 for i,campos in enumerate([['LT01','15','2090-01-01'],['LT02','5','']]):
  if i:d.locator('.pp-r-add').click()
  for j,valor in enumerate(campos):d.locator('.pp-r-linhas input').nth(4*i+j).fill(valor)
 d.locator('button[type=submit]').click();expect(d).to_have_count(0)
 assert t.evaluate('appMateriais.materiais[0].quantidade===80&&Lotes.pendente(appMateriais.materiais[0])===65')
 assert send('GET','/obras/gama/controle/movimentacoes')['fields']['movimentacoes']['arrayValue'].get('values',[])==[]
 q('[data-pp-qr="M"][data-item="1"]').click()
 expect(q('#pp-leitor')).to_contain_text('A conferir')
 expect(q('#pp-leitor .pp-acoes-qr button')).to_have_count(2)
 expect(q('#pp-leitor [aria-label="Etiqueta · LT01"]')).to_have_count(1)
 t.keyboard.press('Escape')
 t.evaluate("appMateriais.abrirModalBaixaKit('kit_01')")
 q('#baixaKitQuantidade').fill('4')
 assert q('#btnConfirmarBaixaKit').is_disabled()
 t.evaluate('appMateriais.fecharModalBaixaKit()')
 print('OK integração saldo 80, pendente 65, QR disponível só para lote regular, kit de 20 bloqueado')

def baixa(t,adm):
 q=t.locator
 pedido(t)
 expect(q('#pp-local-kit')).to_contain_text('Primeira baixa')
 t.context.set_offline(True);q('#btnConfirmarBaixaKit').click()
 assert t.evaluate("appMateriais.materiais[0].quantidade===80 && !appMateriais.baixaKitPendingPayload")
 t.context.set_offline(False)
 q('#btnConfirmarBaixaKit').click()
 t.wait_for_function('appMateriais.materiais[0].quantidade===75')
 pedido(t);expect(q('#pp-local-kit')).to_contain_text('Retirada anterior')
 q('#pp-local-kit textarea').fill('Faltou um componente');q('#pp-local-kit button').click()
 expect(q('#pp-local-kit')).to_contain_text('Aguardando Administração')
 adm.locator('#pp-kits-pedidos').click()
 adm.locator('.pp-box .pp-link').click()
 expect(adm.locator('.pp-box ol li')).to_have_count(2)
 adm.locator('.pp-box .pp-acoes button').first.click()
 expect(adm.locator('.pp-msg')).to_contain_text('concedida')
 adm.locator('.pp-fechar').click()
 t.evaluate("ObraCampo.verificar()");expect(q('#pp-local-kit')).to_contain_text('Aprovada')
 q('#btnConfirmarBaixaKit').click()
 t.wait_for_function('appMateriais.materiais[0].quantidade===70')
 pedido(t);expect(q('#pp-local-kit')).to_contain_text('Nova baixa bloqueada')
 t.evaluate('appMateriais.fecharModalBaixaKit()')
 print('OK baixa, bloqueio offline, pedido no app, aprovação no site, consumo único e novo bloqueio')
erros=[]
with sync_playwright() as pw:
 browser=pw.chromium.launch(executable_path=str(Path(os.environ['CHROME']).resolve()),args=['--no-sandbox'])
 a=b=None
 try:
  a=tela('estoque2','almoxarife',360,True);b=tela('admin2','admin',1240,False)
  diario(a,b);regularizar(a);baixa(a,b)
  sup=tela('supervisor','supervisor',320,True)
  cont=sup.evaluate("__fb.painelSimulado('gama')")
  assert cont==dict(abertos=0,urgentes=0,pendencias=0,concluidos=1),cont
  assert sup.evaluate("__fb.painelSimulado('beta')")==None
  sup.evaluate('''cont=>{window.PainelObras.abrir({u:{role:'supervisor',uid:'supervisor',nome:'Teste'},carregar:async()=>({obras:[{id:'gama',nome:'Teste',ativo:true,pendenteResumo:true,diario:cont}],usuarios:[],eventos:[]}),fechar:()=>{}})}''',cont)
  painel=sup.locator('#area-geral .pp-d-painel')
  expect(painel).to_contain_text('Resolvidos 1')
  assert 'Conferido.' not in painel.inner_text() and '12345' not in painel.inner_text()
  print('OK painel 320 px, indicadores da obra sem o conteúdo do Diário')
  sup.close()
  tela('engenharia','engenharia',320,True).close()
  assert not erros,erros
  print('OK visibilidade dos perfis')
 except:
  for t in [a,b]:
   if t:print('render',t.evaluate("[window.msgs,document.querySelector('.pp-msg')?.textContent,document.getElementById('pp-local-kit')?.innerText?.slice(0,95)]"))
  print(erros);raise
 finally:browser.close()
