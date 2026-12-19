// Interface do site e da versão instalada na tela inicial. Não armazena dados nem intercepta requisições.
(()=>{
 const app=new URL(location.href).searchParams.get('app');
 const instalado=matchMedia('(display-mode: standalone)').matches || navigator.standalone===true;
 if(app==='almoxarife'||app==='ios'||instalado){
  document.body.classList.add('capacitor');
  if(document.getElementById('acesso-titulo'))document.getElementById('acesso-titulo').textContent='Almoxarifado';
 }
 const instalar=document.getElementById('instalar'), ajuda=document.getElementById('ajuda-app');
 let evento;
 if(instalado)instalar.hidden=true;
 window.addEventListener('beforeinstallprompt',e=>{ e.preventDefault();evento=e; });
 instalar.addEventListener('click',async()=>{
  if(evento){
    const p=evento;evento=null;
    try{await p.prompt();if((await p.userChoice).outcome==='accepted')return}catch{}
  }
  ajuda.hidden=!ajuda.hidden;
  instalar.setAttribute('aria-expanded',String(!ajuda.hidden));
 });
 window.addEventListener('appinstalled',()=>{instalar.hidden=ajuda.hidden=true;evento=null});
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
