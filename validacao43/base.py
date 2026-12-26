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
