// Interface do site e da versão instalada na tela inicial. Não armazena dados nem intercepta requisições.
(()=>{
 const app=new URL(location.href).searchParams.get('app');
 const instalado=matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
 if(app==='almoxarife'||app==='ios'||instalado){
  document.body.classList.add('capacitor');
  if(document.getElementById('acesso-titulo'))document.getElementById('acesso-titulo').textContent='Almoxarifado';
 }
 const instalar=document.getElementById('instalar'), ajuda=document.getElementById('ajuda-app');
 const android=navigator.userAgentData?.platform==='Android'||/Android/i.test(navigator.userAgent);
 const ios=/iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
 const baixar=document.getElementById('baixar-apk');
 const expandir=aberto=>{
  ajuda.hidden=!aberto;
  instalar.setAttribute('aria-expanded',String(aberto));
  if(aberto)ajuda.scrollIntoView({block:'nearest'});
 };
 // No Android, o toque segue o link do APK assinado, inclusive dentro do atalho web antigo.
 window.addEventListener('beforeinstallprompt',e=>e.preventDefault());
 if(android){
  document.getElementById('app-iphone').hidden=true;
  baixar.querySelector('span').textContent='Instalar aplicativo';
  baixar.setAttribute('title','Baixar o APK para Android');
  instalar.before(baixar);
  instalar.hidden=true;
  baixar.addEventListener('click',()=>expandir(true));
 }else{
  if(ios)document.getElementById('app-android').hidden=true;
  if(ios&&instalado)instalar.hidden=true;
  instalar.addEventListener('click',()=>expandir(ajuda.hidden));
 }
 const painel=document.getElementById('ir-painel');
 const gestao=location.hash==='#painel-geral';
 window.areaLogin=gestao?'painel':'obra';
 if(gestao){
   document.getElementById('acesso-titulo').textContent='Painel Geral';
   painel.textContent='Voltar ao Controle de Materiais';
   document.getElementById('criar').hidden=true;
   document.getElementById('criar').parentElement.style.gridTemplateColumns='1fr';
   document.querySelector('#login-screen .linha-secundaria').hidden=true;
 }else{
   document.getElementById('criar').parentElement.prepend(document.getElementById('criar'));
 }
 painel.onclick=()=>{
   if(gestao){history.replaceState(null,'',location.pathname+location.search);location.reload()}
   else location.assign('./painel/');
 };
})();
