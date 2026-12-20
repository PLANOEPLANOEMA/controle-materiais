import urllib.request as u,urllib.error,json,base64,time,copy,secrets
url='http://127.0.0.1:8176/v1/projects/demo-obras/databases/(default)/documents'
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
 return enc({'alg':'none','typ':'JWT'})+'.'+enc(dict(sub=id,user_id=id,iat=now,exp=now+3500,aud='demo-obras',auth_time=now,iss='https://securetoken.google.com/demo-obras',email_verified=True,firebase={'sign_in_provider':'password'}))+'.'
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
def prova(obra,uid,aceito,tipo='ok'):
 caminho='controle/saldo_nf' if obra=='vila-emma' else 'obras/'+obra+'/controle/saldo_nf'
 original=dict(updatedAt=1,dados=dict(materiais=[{'id':1}],nfs=[{'materialId':1,'quantidade':3}],contratos=[dict(id=81,valorInicial=1234.56)],aditivos=[dict(id=10,contratoId=81,valor=12)]))
 gravar(caminho,original)
 alterado=copy.deepcopy(original);alterado['updatedAt']=2
 rs='T'+secrets.token_hex(4).upper()
 doc='rs_0_'+rs;ref='obras/'+obra+'/aditivos/'+doc
 a={'id':doc,'contratoId':81,'valor':42.36};alterado['dados']['aditivos'].append(a)
 rec={'contratoId':81,'indice':0,'posicao':1,'rs':rs,'centavos':4236,'uid':uid,'autor':'Teste','motivo':'Alteração de teste','data':'2026-12-20'}
 if tipo=='autor':rec['uid']='outra'
 if tipo=='quantia':rec['centavos']=4321
 if tipo=='vinculo':rec['contratoId']=99;a['contratoId']=99
 if tipo=='estoque':alterado['dados']['materiais']=[]
 if tipo=='substitui':alterado['dados']['aditivos'][0]['valor']=3
 if tipo=='inicial':alterado['dados']['contratos'][0]['valor']=3
 if tipo=='outro':ref=ref.replace(obra,'zeta')
 wr=op(ref,rec)
 wr['updateTransforms']=[{'fieldPath':'quando','setToServerValue':'REQUEST_TIME'}]
 writes=[op(caminho,alterado),wr]
 if tipo=='semrecibo':writes=writes[:1]
 if tipo=='solto':writes=writes[1:]
 send('POST',':commit',{'writes':writes},uid,aceito)
 if aceito:
  send('GET','/'+ref,None,uid,True);send('GET','/'+ref,None,'engenharia',False)
  send('POST',':commit',{'writes':writes},uid,False)
  send('DELETE','/'+ref,None,uid,False);send('POST',':commit',{'writes':[op(caminho,original)]},uid,False)
 print('OK',obra,uid,tipo,aceito)
for a in ('vila-emma','nova','zeta','pausada'):gravar('obras/'+a,dict(ativo=a!='pausada'))
for perfil in ('admin','supervisor','geral','engenharia','almoxarife','inativo','outra'):
 gravar('acessos/'+perfil,dict(ativo=perfil!='inativo',nome='Teste',geral=perfil=='geral',obras={a:perfil for a in ['nova','vila-emma','pausada']}))
 prova('vila-emma',perfil,perfil in ['admin','geral','supervisor'])
prova('nova','supervisor',True);prova('pausada','geral',False);prova('zeta','admin',False)
for n in ('autor','quantia','vinculo','estoque','substitui','inicial','outro','semrecibo','solto'):prova('nova','admin',False,n)
