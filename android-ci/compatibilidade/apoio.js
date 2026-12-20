import 'core-js/stable/global-this';
import 'core-js/stable/object/has-own';
import 'core-js/stable/object/from-entries';
import 'core-js/stable/array/at';
import 'core-js/stable/array/flat-map';
import 'core-js/stable/array/flat';
import 'core-js/stable/string/match-all';
import 'core-js/stable/string/replace-all';
import 'core-js/stable/string/at';
import 'core-js/stable/structured-clone';
import 'core-js/stable/promise/finally';
import 'core-js/stable/queue-microtask';
for(const p of [Element.prototype,DocumentFragment.prototype]){
 if(!p.replaceChildren)Object.defineProperty(p,'replaceChildren',{configurable:true,writable:true,value:function(...filhos){
  while(this.firstChild)this.removeChild(this.firstChild);
  this.append(...filhos);
 }});
}
if(!window.globalThis)window.globalThis=window;
document.addEventListener('DOMContentLoaded',()=>{
 const tela=document.querySelector('#login-screen');
 if(!tela)return;
 const painel=()=>document.body.classList.toggle('painel-aberto',!!document.getElementById('area-geral'));
 new MutationObserver(painel).observe(document.body,{childList:true});painel();
 if(!CSS.supports('selector(:has(*))')){
  const ocultar=()=>document.body.classList.toggle('sobreposicao-aberta',!!document.querySelector('.modal.active,.mobile-menu.active'));
  new MutationObserver(ocultar).observe(document.body,{attributes:true,attributeFilter:['class'],subtree:true});ocultar();
 }
 setTimeout(()=>{
  const b=document.getElementById('enviar'),v=document.getElementById('aviso');
  if(!b.disabled||!v||tela.classList.contains('hidden')||document.getElementById('area-geral')||tela.hasAttribute('data-entrada'))return;
  if(!/Conectando ao serviço|Falha ao iniciar|possível conectar ao serviço|Serviço de acesso indisponível/.test(v.textContent))return;
  v.textContent='Não foi possível preparar o acesso. Tente novamente. Se persistir, atualize o Android System WebView ou o Chrome neste aparelho.';
  v.dataset.tipo='erro';
  const recarregar=document.createElement('button');recarregar.type='button';recarregar.id='recarregar';
  recarregar.textContent='Tentar novamente';recarregar.onclick=()=>location.reload();
  tela.querySelector('.login-container').append(recarregar);
 },8000);
});
