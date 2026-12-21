(()=>{
'use strict';
const L=window.Lotes, el=id=>document.getElementById(id), texto=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const chave=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,'0')).join('');
const selo=l=>'<span class="pp-sem" data-s="'+texto(l.status)+'">'+texto(l.status)+'</span>';
function resumo(ms){
 const ls=L.listar(ms);
 if(!ls.length)return '';
 const n=ls.filter(l=>l.status!=='Regular').length;
 return '<details class="pp-lote"><summary>Validades · '+n+' em alerta de '+ls.length+' lote(s)</summary>'+ls.map(l=>'<div class="pp-linha"><span>'+texto(l.nome)+' · '+texto(l.codigo)+' · '+l.saldo+' un. · '+L.exibir(l.validade)+' '+texto(l.local)+'</span>'+selo(l)+'</div>').join('')+'</details>';
}
function linha(l={},fixo=false){
 const div=document.createElement('div');div.className='pp-lote';div.dataset.linha='sim';
 const campo=(k,n,t='text',valor='',mais='')=>'<label>'+n+'<input type="'+t+'" data-k="'+k+'" value="'+texto(valor)+'" '+mais+(fixo?' disabled':'')+'></label>';
 div.innerHTML='<div class="pp-grade">'+campo('codigo','Lote *','text',l.codigo,'maxlength="48" required')+campo('saldo','Quantidade *','number',l.saldo,'required min="1" step="1"')+
 campo('validade','Validade *','date',l.validade,'required')+campo('recebimento','Recebido em *','date',l.recebimento||L.dia(),'required max="'+L.dia()+'"')+
 campo('fabricacao','Fabricação','date',l.fabricacao,'max="'+L.dia()+'"')+campo('local','Local no estoque','text',l.local,'maxlength="60"')+'</div>';
 return div;
}
function coletar(row){
 const vals=Object.fromEntries([...row.querySelectorAll('input[data-k]')].map(i=>[i.dataset.k,i.value.trim()]));
 vals.saldo=Number(vals.saldo);vals.codigo=L.normalizar(vals.codigo);
 L.exigir(Number.isSafeInteger(vals.saldo)&&vals.saldo>0,'Confira a quantidade.');
 return vals;
}
function configurar(m){
 const ativo=Array.isArray(m?.lotes),c=el('pp-controle'),t=el('pp-ativos'),q=el('quantidadeMaterial'),box=el('pp-linhas');
 q.readOnly=ativo;q.min=ativo?'0':'1';c.checked=c.disabled=ativo;
 const campos=[...t.querySelectorAll('[data-dias]')];
 campos.forEach((f,i)=>f.value=(m?.faixas||[30,15,7])[i]);
 function add(){
   const row=linha();
   const b=document.createElement('button');b.type='button';b.textContent='Remover este lote';
   b.onclick=()=>{if(box.children.length>1)row.remove()};row.append(b);box.append(row);
 }
 function mostrar(){
   t.hidden=!c.checked;campos.forEach(x=>x.disabled=!c.checked);
   el('pp-adicionar').hidden=ativo;
   box.replaceChildren();if(!c.checked)return;
   if(ativo)box.innerHTML=resumo([m])+'<small>Use Registrar entrada na ficha para acrescentar saldo.</small>';
   else add();
 }
 c.onchange=mostrar;el('pp-adicionar').onclick=add;mostrar();
}
function cadastro(m,q){
 if(!el('pp-controle').checked){L.exigir(!m?.lotes,'Não é possível desativar lotes já vinculados.');return {}}
 const faixas=[...el('pp-ativos').querySelectorAll('[data-dias]')].map(f=>Number(f.value));
 L.exigir(faixas.every(d=>Number.isInteger(d)&&d>=0&&d<=730)&&faixas[0]>faixas[1]&&faixas[1]>faixas[2],'Informe os prazos de alerta em ordem decrescente.');
 const lotes=m?.lotes||[...el('pp-linhas').querySelectorAll('[data-linha]')].map(coletar);
 if(m)L.exigir(Number(m.quantidade)===q,'Confira o saldo físico atual antes de ativar os lotes.');
 L.conferir({quantidade:q,lotes});
 return {lotes,faixas};
}
function selecao(m,qt,preferido=''){
 const box=document.createElement('div');box.className='pp-lote';box.dataset.plano=String(m.id);
 const disp=L.disponiveis(m),rot=l=>l.codigo+' · '+L.exibir(l.validade)+' · saldo '+l.saldo;
 box.innerHTML='<label>'+texto(m.nome)+' · Retirar primeiro de<select aria-label="Lote inicial">'+disp.map(l=>'<option value="'+texto(l.codigo)+'">'+texto(rot(l))+'</option>').join('')+'</select></label><div class="pp-aviso" hidden></div><p aria-live="polite"></p>';
 const sel=box.querySelector('select'),aviso=box.querySelector('.pp-aviso');
 if(disp.some(l=>l.codigo===preferido))sel.value=preferido;
 function atualizar(){
   const antes=disp[0],atual=disp.find(l=>l.codigo===sel.value);
   aviso.hidden=!antes||!atual||antes.validade>=atual.validade;
   if(!aviso.hidden){
     aviso.textContent='O lote '+antes.codigo+' vence primeiro em '+L.exibir(antes.validade)+' e tem '+antes.saldo+' disponíveis. ';
     const b=document.createElement('button');b.type='button';b.textContent='Usar '+antes.codigo;b.onclick=()=>{sel.value=antes.codigo;atualizar()};aviso.append(b);
     const k=document.createElement('button');k.type='button';k.textContent='Manter '+atual.codigo;k.onclick=()=>{aviso.hidden=true};aviso.append(k);
   }
   const p=box.querySelector('p');
   try{
     const plano=L.sugerir(m,qt(),sel.value);
     p.textContent='Baixa prevista · '+plano.map(i=>i.codigo+' × '+i.q).join(' / ');
     box.dataset.confirmado=JSON.stringify(plano);
   }catch(e){p.textContent=e.message;box.dataset.confirmado=''}
 }
 sel.onchange=atualizar;box.prev=atualizar;atualizar();return box;
}
function abrirRetirada(m,preferido){
 const box=el('pp-retirada'),q=el('retiradaQuantidade');box.replaceChildren();q.oninput=null;
 if(!m.lotes)return;
 try{const t=selecao(m,()=>Number(q.value),preferido);box.append(t);q.oninput=t.prev}catch{box.textContent='Confira a composição do estoque por lote.'}
}
function obter(m,n,raiz){
 if(!m?.lotes)return null;
 const box=[...raiz.querySelectorAll('[data-plano]')].find(x=>x.dataset.plano===String(m.id));
 L.exigir(box?.dataset.confirmado,'Confira a quantidade e os lotes disponíveis.');
 const plano=JSON.parse(box.dataset.confirmado);
 L.aplicar(m,n,plano);return plano;
}
function retirada(m,n){return obter(m,n,el('pp-retirada'))}
function kit(rows,box){
 for(const r of rows)if(r.material?.lotes){
  try{const el=selecao(r.material,()=>r.total);box.append(el);if(!el.dataset.confirmado)r.ok=false}catch{box.append('Confira os lotes de '+r.material.nome);r.ok=false}
 }
}
function planos(kit,n,ms){
 const ar=[];
 for(const i of kit.itens){
  const m=ms.find(x=>String(x.id)===String(i.materialId));
  const plano=obter(m,Number(i.quantidade)*n,el('previsaoBaixaKit'));
  if(plano)ar.push({id:m.id,plano});
 }
 return ar;
}
function entrada(x){
 const u=window.acessoSeguro.atual();if(!u||!window.auth.pode('editar_materiais'))return;
 const d=el('pp-entrada'),form=d.querySelector('form'),box=el('pp-recibo'),aviso=el('pp-erro-entrada');
 const operacao=chave();aviso.textContent='';box.replaceChildren();
 d.querySelector('h3').textContent='Entrada de '+x.nome;
 const b=form.querySelector('[type=submit]');b.disabled=false;
 if(x.lotes)box.append(linha());else box.innerHTML='<label>Quantidade recebida<input type="number" min="1" step="1" required></label>';
 form.onsubmit=async e=>{
   e.preventDefault();if(b.disabled||window.acessoSeguro.atual()!==u||!window.auth.pode('editar_materiais'))return;
   b.disabled=true;
   try{
     const l=x.lotes?coletar(box):null;
     const salvo=await window.__fb.receberMaterial(x.id,String(x.origem||''),l?l.saldo:Number(box.querySelector('input').value),l,operacao);
     if(window.acessoSeguro.atual()!==u)return;
     const appM=window.appMateriais;appM.materiais=appM.materiais.map(m=>m.id===x.id?{...m,quantidade:salvo.quantidade,...(salvo.lotes?{lotes:salvo.lotes}:{})}:m);
     appM.buscarMateriais();d.close();window.app.mostrarAlerta('Entrada registrada.','success');
   }catch(err){aviso.textContent=err.code==='kit/validation'?err.message:'Confira o estoque e a rede. Tente novamente nesta janela.'}
   finally{b.disabled=false}
 };d.querySelector('[type=button]').onclick=()=>d.close();d.showModal();
}
window.Validade={cadastro,configurar,abrirRetirada,retirada,kit,planos,resumo,entrada,selo};
})();
