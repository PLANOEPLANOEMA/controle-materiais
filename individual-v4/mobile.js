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
 painel.onclick=()=>{
   document.getElementById('acesso-titulo').textContent='Painel Geral';
   document.getElementById('aviso').textContent='Use a conta de Administrador Geral ou de supervisor. As demais contas entram na obra autorizada.';
   document.getElementById('login-input').focus();
 };
 if(location.hash==='#painel-geral')document.getElementById('acesso-titulo').textContent='Painel Geral';
})();
