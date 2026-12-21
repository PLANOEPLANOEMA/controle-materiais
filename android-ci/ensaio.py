import subprocess,time,pathlib,xml.etree.ElementTree as ET,re
def adb(*args):
 return subprocess.check_output(['adb','shell',*args],timeout=20).decode().strip()
def tela():
 try:
  adb('uiautomator','dump','/sdcard/plano.xml')
  return list(ET.fromstring(adb('cat','/sdcard/plano.xml')).iter('node'))
 except Exception:return []
def botao(opcoes,pressionar=True,limite=14):
 for _ in range(limite):
  itens=tela()
  for e in itens:
   if any(a in e.get('text','').lower() for a in opcoes):
    if pressionar:
     a,b,c,d=map(int,re.findall(r'\d+',e.get('bounds')))
     adb('input','tap',str((a+c)//2),str((b+d)//2))
    return
  time.sleep(.65)
 print([(e.get('class'),e.get('text','')[:80]) for e in itens if e.get('text')][:15])
 raise RuntimeError('Controle não localizado: '+str(opcoes))
def instalada():
 s=adb('dumpsys','package','com.plano.controlemateriais.obras')
 return re.search(r'versionCode=(\d+)',s)[1]

assert instalada()=='39'
botao(['controle de materiais'],True,20)
botao(['entrar na obra'],False)
def conferir():
 itens=tela()
 textos=' '.join(x.get('text','').lower() for x in itens)
 assert 'instalar aplicativo' not in textos and 'conectando ao serviço' not in textos and 'concluídos' not in textos
 assert any('entrar na obra' in x.get('text','').lower() and x.get('enabled')=='true' for x in itens)
conferir()
print('OK tela da obra sem painel, com botão Entrar habilitado',flush=True)
botao(['primeiro acesso'])
botao(['nome completo'],False)
print('OK primeiro acesso',flush=True)
botao(['início'])
botao(['painel geral'])
botao(['entrar no painel geral'],False)
print('OK painel geral',flush=True)
