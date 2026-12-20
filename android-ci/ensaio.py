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
   if e.get('text','').lower() in opcoes:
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
assert instalada()=='33'
botao(['tentar novamente'],False)
print('OK bloqueio com versão inválida',flush=True)
pathlib.Path('qa/versao-android.txt').write_bytes(pathlib.Path('oficial').read_bytes())
botao(['tentar novamente'])
botao(['atualizar agora'])
botao(['cancel','cancelar'])
botao(['atualizar agora'],False)
assert instalada()=='33'
print('OK cancelamento mantém 33 sem liberar uso',flush=True)
botao(['atualizar agora'])
botao(['update','atualizar','install','instalar'])
for _ in range(60):
 if instalada()=='34':break
 time.sleep(1)
assert instalada()=='34'
print('OK versão 34 instalada pelo próprio app',flush=True)
adb('am','start','-W','-n','com.plano.controlemateriais.obras/.MainActivity')
botao(['controle de materiais'],False,22)
print('OK menu liberado após instalação',flush=True)

