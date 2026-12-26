import urllib.request as u,urllib.error,json,base64,time,copy,secrets
url='http://127.0.0.1:8188/v1/projects/demo-obras/databases/(default)/documents'
nome=url.split('/v1/')[1]
def v(a):
 if type(a)==bool:return {'booleanValue':a}
 if type(a)==dict:return {'mapValue':{'fields':{k:v(x) for k,x in a.items()}}}
 if type(a)==list:return {'arrayValue':{'values':[v(i) for i in a]}}
 if type(a)==str:return {'stringValue':a}
 return {'integerValue':str(a)} if type(a)==int else {'doubleValue':a}
def user(id):
 now=int(time.time())
 enc=lambda o:base64.urlsafe_b64encode(json.dumps(o).encode()).decode().rstrip('=')
 return enc({'alg':'none','typ':'JWT'})+'.'+enc(dict(sub=id,user_id=id,iat=now,exp=now+3500,aud='demo-obras',auth_time=now,iss='https://securetoken.google.com/demo-obras',email=id+'@teste.invalid',email_verified=True,firebase={'sign_in_provider':'password'}))+'.'
def send(m,p,data=None,id=None,ok=True):
 req=u.Request(url+p,data=json.dumps(data).encode() if data else None,headers={'Content-Type':'application/json','Authorization':'Bearer '+(user(id) if id else 'owner')},method=m)
 try:
  with u.urlopen(req) as r:d=json.load(r)
 except urllib.error.HTTPError as e:
  if not ok and e.code==403:return
  raise Exception((e.code,e.read().decode()[:410]))
 assert ok,'acesso indevido'
 return d
def gravar(p,d):send('PATCH','/'+p,{'fields':v(d)['mapValue']['fields']})
def op(p,d):return {'update':{'name':nome+'/'+p,'fields':v(d)['mapValue']['fields']}}
for obra in ['alfa','beta','vila-emma','inativa']:gravar('obras/'+obra,{'ativo':obra!='inativa'})
for uid,cargo in [('geral','geral'),('adm','admin'),('segundo','admin'),('outro','admin'),('estoque','almoxarife'),('sup','supervisor'),('eng','engenharia'),('ex','admin')]:
 gravar('acessos/'+uid,{'ativo':uid!='ex','nome':uid,'email':uid+'@teste.invalid','geral':cargo=='geral','obras':{('beta' if uid=='outro' else 'alfa'):cargo,'inativa':cargo,'vila-emma':cargo}})
def data(p,d):
 r=op(p,d);r['updateTransforms']=[{'fieldPath':'quando','setToServerValue':'REQUEST_TIME'}];return r
def commit(ops,id,ok=True):return send('POST',':commit',{'writes':ops},id,ok)
def local(usuario='estoque',situacao='utilizado',id='a',anterior='',q=1,orig='a'):
 x=dict(kitId='k',torre='B',pavimento='2',chave='k~B~2',versao=id,anterior=anterior,situacao=situacao,uid=usuario,autor=usuario,ultima=dict(id=orig,nome='estoque',kitNome='Tipo',responsavel='Equipe',motivo='Teste',dataHora='2026-12-26T03:00:00Z',quantidade=q))
 if situacao!='utilizado':x['solicitacao']=dict(uid='estoque',nome='estoque',quantidade=1,motivo='Houve quebra')
 if situacao in ['aprovado','recusado']:x['parecer']=''
 return x
def operacoes(x,o='alfa'):
 path='obras/'+o+'/kitLocais/'+x['chave']
 ops=[data(path,x),data(path+'/historico/'+x['versao'],x)]
 if x['situacao']=='utilizado':
  u=x['ultima'];r=dict(id=x['versao'],kitId=x['kitId'],kitNome=u['kitNome'],quantidadeKits=u['quantidade'],responsavel=u['responsavel'],data='2026-12-26',dataHora=u['dataHora'],fingerprint='f',itens=[1],criadoPor=x['uid'],localKit=x['chave'],anterior=x['anterior'],motivo=u['motivo'])
  prefixo=('' if o=='vila-emma' else 'obras/'+o+'/')+'controle/'
  item=dict(idBaixaKit=x['versao'],origem='baixa_kit',kitId=x['kitId'],torre=x['torre'],pavimento=x['pavimento'],quantidadeKits=r['quantidadeKits'],lancadoPor=x['uid'])
  ops.append(op(prefixo+'materiais',dict(materiais=[1],updatedAt=11)))
  ops.append(op(prefixo+'movimentacoes',dict(movimentacoes=[item],materiais=[1],materiaisUpdatedAt=11)))
  ops.append(op(('' if o=='vila-emma' else 'obras/'+o+'/')+'controle/baixa_kit_'+r['id'],r))
 return ops
ops=operacoes(local());commit(ops[:2]+ops[-1:],'estoque',False);commit(ops[2:-1],'estoque',False);commit(ops[:-1],'estoque',False);commit(ops[-1:],'estoque',False)
for o in ['beta','inativa']:commit(operacoes(local(),o),'estoque',False)
for id in ['ex','eng','outro']:commit(operacoes(local(id)),id,False)
commit(operacoes(local(),'vila-emma'),'estoque')
from concurrent.futures import ThreadPoolExecutor
def disputa(i):
 try:commit(operacoes(local(id=i,orig=i)),'estoque');return i
 except Exception as e:
  assert '403' in str(e);return None
with ThreadPoolExecutor(2) as pool: vencedores=list(filter(None,pool.map(disputa,['a','aa'])))
assert len(vencedores)==1
orig=vencedores[0]
commit(operacoes(local(id='b',anterior=orig,orig='b')),'estoque',False)
commit(operacoes(local('estoque','pendente','p',orig,orig=orig)),'estoque')
for u1 in ['sup','geral','ex','outro','estoque','eng']:commit(operacoes(local(u1,'aprovado','dec','p',orig=orig)),u1,False)
commit(operacoes(local('adm','recusado','rec','p',orig=orig)),'adm')
commit(operacoes(local(id='b',anterior='rec',orig='b')),'estoque',False)
commit(operacoes(local('estoque','pendente','p2','rec',orig=orig)),'estoque')
commit(operacoes(local('adm','aprovado','dec','p2',orig=orig)),'adm')
commit(operacoes(local('segundo','recusado','rec2','p2',orig=orig)),'segundo',False)
commit(operacoes(local(id='b',anterior='dec',q=2,orig='b')),'estoque',False)
commit(operacoes(local(id='b',anterior='dec',orig='b')),'estoque')
commit(operacoes(local(id='c',anterior='dec',orig='c')),'estoque',False)
send('DELETE','/obras/alfa/kitLocais/k~B~2/historico/dec',None,'adm',False)
print('OK Firestore: disputa, isolamento, operações completas, perfis, decisão, quantidade, uso único e histórico')
id='f'*32
base='obras/alfa/diario/'+id
ind='obras/alfa/indicadoresDiario/'+id
anot=base+'/historico/'+id
def diario(autor='estoque',versao=id,cont=1,anterior='',n=0):
 info=dict(tipo='Pendência',prioridade='Alta',situacao='Aberto' if cont==1 else 'Resolvido',versao=versao)
 doc=dict(id=id,obra='alfa',protocolo='DO-'+id.upper(),titulo='Conferir entrega',categoria='Estoques',vinculos=dict(material='Areia',fornecedor='Loja',pedido='456',nf='123'),uid='estoque',autor='estoque',sequencia=cont,**info)
 hist=dict(id=id,versao=versao,anterior=anterior,sequencia=cont,uid=autor,autor=autor,texto='Uma anotação',prioridade=info['prioridade'],situacao=info['situacao'],anexos=[],partes=n)
 if n:hist['anexos']=[dict(nome='Foto.jpg',ext='jpg',tamanho=n*524288,inicio=0,partes=n,hash='0'*64)]
 p=base+'/historico/'+versao
 principal=op(base,doc)
 principal['updateTransforms']=[{'fieldPath':'atualizado','setToServerValue':'REQUEST_TIME'}]
 if cont==1:principal['updateTransforms'].append({'fieldPath':'criado','setToServerValue':'REQUEST_TIME'})
 else:principal['update']['fields']['criado']=send('GET','/'+base)['fields']['criado']
 return [principal,data(p,hist),op(ind,info)]+[op(p+'/partes/'+str(i),dict(indice=i,conteudo='AA==')) for i in range(n)]
for u1 in ['sup','eng','ex','outro']:commit(diario(u1),u1,False)
commit(diario()[:-1],'estoque',False)
commit(diario(n=2)[:-1],'estoque',False)
mal=diario();mal[2]['update']['fields']['texto']=v('Não pode');commit(mal,'estoque',False)
commit(diario(n=6),'estoque')
for p in [base,anot,anot+'/partes/0']:
 for u1 in ['sup','eng','ex','outro']:send('GET','/'+p,None,u1,False)
 send('GET','/'+p,None,'adm')
 send('DELETE','/'+p,None,'geral',False)
 for u1 in ['adm','estoque']:commit([op(p,{'texto':'Edição'})],u1,False)
for u1 in ['sup','adm','geral']:send('GET','/'+ind,None,u1)
for u1 in ['ex','outro']:send('GET','/'+ind,None,u1,False)
commit(diario('adm','c'*32,2,'antigo'),'adm',False)
proximo=diario('adm','d'*32,2,id)
mal=copy.deepcopy(proximo);mal[0]['update']['fields']['autor']=v('adm');commit(mal,'adm',False)
commit(proximo,'adm')
commit(diario('adm','e'*32,2,id),'adm',False)
gravar('acessos/estoque',{'ativo':True,'obras':{'beta':'almoxarife'},'email':'estoque@teste.invalid','nome':'estoque'})
send('GET','/'+anot,None,'estoque',False)
gravar('acessos/sucessor',{'ativo':True,'obras':{'alfa':'almoxarife'},'email':'sucessor@teste.invalid','nome':'sucessor'})
send('GET','/'+anot,None,'sucessor')
commit(diario('sucessor','b'*32,3,'d'*32),'sucessor')
gravar('obras/alfa',{'ativo':False})
send('GET','/'+base,None,'sucessor',False);send('GET','/'+ind,None,'sup',False)
print('OK Diário: 6 partes, histórico, autor, registro simultâneo, anexos, indicadores, troca de função e isolamento')
