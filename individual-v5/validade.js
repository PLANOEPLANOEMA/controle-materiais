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
// O código identifica um material na obra aberta. Grupo, nome e QR continuam independentes.
const padronizar=v=>String(v??'').normalize('NFC').trim().replace(/\s+/g,' ').toLocaleUpperCase('pt-BR');
const valido=c=>c.length<=60&&/[A-ZÀ-ÖØ-Þ]/.test(c)&&!(/[\x00-\x1f\x7f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/.test(c));
function codigo(m){
 const c=padronizar(m?.codigoMaterial);
 return valido(c)?c:'';
}
const estoque=()=>window.appMateriais?.materiais||[];
function configurarCodigo(m){
 const campo=el('pp-codigo-material'),opcoes=el('pp-codigos'),info=el('pp-vinculos');
 campo.value=codigo(m);
 const outros=estoque().filter(x=>x.id!==m?.id&&codigo(x));
 const usados=[...new Set(outros.map(codigo))].sort((a,b)=>a.localeCompare(b,'pt-BR',{numeric:true}));
 opcoes.replaceChildren();
 for(const c of usados)opcoes.append(new Option(c,c));
 function mostrar(){
  const c=padronizar(campo.value);
  campo.setCustomValidity(c&&!valido(c)?'Use um código com letras, como CIMENTO, de até 60 caracteres.':'');
  info.replaceChildren();
  if(!c||!valido(c)){
   info.textContent=c?campo.validationMessage:'Repita o código em cartões do mesmo material e unidade para comparar validades nesta obra.';
   return;
  }
  const iguais=outros.filter(x=>codigo(x)===c);
  if(!iguais.length){info.textContent='Primeiro cartão com este código na obra. Use o mesmo código nos próximos lotes.';return}
  const t=document.createElement('b');
  t.textContent='Outros cartões com este código na obra ('+iguais.length+')';
  info.append(t);
  for(const x of iguais.slice(0,4)){
   const linha=document.createElement('div');
   linha.textContent=x.nome+(x.lotes?'':' · sem controle de validade');
   info.append(linha);
  }
  if(iguais.length>4)info.append('Mais '+(iguais.length-4)+' cartão(ões). ');
  info.append('Confira o tipo e a unidade. Só os cartões com lotes e validade entram na comparação.');
 }
 campo.oninput=mostrar;
 campo.onchange=()=>{campo.value=padronizar(campo.value);mostrar()};
 mostrar();
}
function codigoCadastro(m){
 const c=padronizar(el('pp-codigo-material').value);
 L.exigir(!c||valido(c),'O código do material deve conter letras. Exemplo: CIMENTO.');
 return c||m?.codigoMaterial?{codigoMaterial:c}:{};
}
function prioridade(m,selecionado){
 const c=codigo(m);
 if(!c||!m.lotes)return null;
 const op=L.disponiveis(m),atual=op.find(l=>l.codigo===selecionado);
 // Se existir opção melhor no cartão atual, manter a escolha local quando ela vence antes ou empata.
 let melhor=null;
 for(const x of estoque()){
  if(x.id===m.id||padronizar(x.unidade||'un.')!==padronizar(m.unidade||'un.')||!x.lotes||codigo(x)!==c||!Number.isSafeInteger(x.id))continue;
  let primeiro;
  try{primeiro=L.disponiveis(x)[0]}catch{continue}
  if(!primeiro||(op[0]&&op[0].validade<=primeiro.validade)||(melhor&&melhor.lote.validade<=primeiro.validade))continue;
  melhor={material:x,lote:primeiro,atual,identidade:JSON.stringify([c,m.id,atual?.codigo,atual?.validade,x.id,x.dataCriacao,x.nome,primeiro.codigo,primeiro.validade,primeiro.saldo])};
 }
 return melhor;
}
function identificar(l){return /^(?:lot|lote)\b/i.test(l.codigo)?l.codigo:'Lote '+l.codigo}
function destacar(d){
 d.focus({preventScroll:true});
 d.scrollIntoView({block:'center',inline:'nearest'});
}
function comparar(m,sel,atualizar){
 const painel=el('pp-comparacao'),q=el('retiradaQuantidade'),u=window.acessoSeguro?.atual();
 let mantido='';
 function exibir(){
  const res=prioridade(m,sel.value);
  painel.replaceChildren();painel.hidden=true;
  if(!res){
   mantido='';
   if(!codigo(m)&&m.lotes.length===1){
    painel.textContent='Para comparar cartões separados, informe o mesmo código do material em Editar.';
    painel.className='pp-dica';painel.hidden=false;
   }
   return false;
  }
  const {material:x,lote:l,atual,identidade}=res;
  if(mantido!==identidade)mantido='';
  painel.hidden=false;
  if(mantido){
   painel.className='pp-dica';
   painel.append('Você manteve '+m.nome+'. ');
   const rever=document.createElement('button');rever.type='button';rever.textContent='Rever sugestão';
   rever.onclick=()=>{mantido='';atualizar()};painel.append(rever);return true;
  }
  painel.className='pp-lote pp-prioridade';
  const titulo=document.createElement('strong'),alvo=document.createElement('div'),origem=document.createElement('div');
  titulo.textContent=atual?identificar(l)+' vence antes':'Lote disponível em outro cartão';
  alvo.textContent=x.nome+' · '+identificar(l)+' · vence em '+L.exibir(l.validade)+' · saldo '+l.saldo+(l.local?' · '+l.local:'');
  origem.textContent='Selecionado: '+m.nome+(atual?' · '+identificar(atual)+' · vence em '+L.exibir(atual.validade):' · sem saldo válido');
  const trocar=document.createElement('button'),manter=document.createElement('button');
  trocar.type=manter.type='button';
  trocar.textContent='Usar '+identificar(l);
  manter.textContent=atual?'Manter '+identificar(atual):'';
  trocar.onclick=()=>{
   const appM=window.appMateriais;
   if(appM?.enviandoRetirada||!u||u!==window.acessoSeguro?.atual()||!window.auth?.pode('registrar_retirada'))return;
   const origemAtual=estoque().find(a=>a.id===m.id);
   const nova=origemAtual&&prioridade(origemAtual,sel.value);
   if(!nova||nova.identidade!==identidade||String(m.id)!==el('retiradaMaterialId').value){
    return window.app.mostrarAlerta('O estoque mudou. Reabra a retirada e confira os lotes.','warning');
   }
   selecionarCartao(nova.material,nova.lote.codigo);
  };
  manter.onclick=()=>{mantido=identidade;atualizar()};
  painel.append(titulo,alvo,origem);
  if(Number(q.value)>l.saldo){
   const nota=document.createElement('div');nota.textContent='O lote sugerido tem apenas '+l.saldo+' un. Confira a quantidade. A baixa usa um cartão por vez.';
   painel.append(nota);
  }
  painel.append(trocar);
  if(atual)painel.append(manter);
  return true;
 }
 painel.conferir=atual=>{
  L.exigir(u===window.acessoSeguro?.atual()&&atual.id===m.id&&codigo(atual)===codigo(m),'Reabra a retirada para conferir o cadastro atualizado.');
  const nova=prioridade(atual,sel.value);
  if(!nova||nova.identidade===mantido)return;
  if(nova.identidade!==prioridade(m,sel.value)?.identidade) L.exigir(false,'O estoque mudou. Reabra a retirada e confira os lotes.');
  exibir();destacar(painel.querySelector('button')||painel);
  L.exigir(false,'Confira primeiro o lote que vence antes. Escolha usar ou manter.');
 };
 return exibir;
}
function selecionarCartao(destino,preferido){
 el('retiradaMaterialId').value=destino.id;
 el('retiradaMaterialNome').value=destino.nome+' (saldo: '+destino.quantidade+')';
 abrirRetirada(destino,preferido);
 destacar(el('retiradaMaterialNome'));
}
function cartoes(m){
 const area=el('pp-cartoes'),u=window.acessoSeguro?.atual(),c=codigo(m);
 if(!c)return;
 const opcoes=estoque().filter(a=>codigo(a)===c&&padronizar(a.unidade||'un.')===padronizar(m.unidade||'un.')&&a.lotes&&Number.isSafeInteger(a.id)).flatMap(a=>{
   try{const lotes=L.disponiveis(a);return lotes.length||a.id===m.id?[{a,l:lotes[0]}]:[]}catch{return []}
 }).sort((x,y)=>(x.l?.validade||'9999').localeCompare(y.l?.validade||'9999'));
 if(opcoes.length<2)return;
 const label=document.createElement('label'),sel=document.createElement('select');
 label.textContent='Cartão do material · '+c;
 for(const {a,l} of opcoes){
   sel.append(new Option(opcoes.some(o=>o.a.id!==a.id&&o.a.nome===a.nome)?(l?identificar(l):'Sem saldo')+' · '+a.nome:a.nome,String(a.id)));
 }
 sel.value=String(m.id);
 sel.onchange=()=>{
   const id=sel.value;sel.value=String(m.id);
   if(window.appMateriais?.enviandoRetirada||!u||u!==window.acessoSeguro?.atual()||!window.auth?.pode('registrar_retirada'))return;
   const destino=estoque().find(a=>String(a.id)===id&&a.lotes&&codigo(a)===c&&padronizar(a.unidade||'un.')===padronizar(m.unidade||'un.'));
   if(!destino)return window.app.mostrarAlerta('Reabra a retirada para conferir o estoque.','warning');
   selecionarCartao(destino,'');
 };
 label.append(sel);area.append(label);area.hidden=false;
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest?.('[data-pp-entrada]');
 if(!b||!b.closest('#materiaisContainer')||!window.auth?.pode('editar_materiais'))return;
 const m=estoque().find(a=>String(a.id)===b.dataset.ppEntrada);
 if(m)entrada({...m,origem:m.dataCriacao});
});

function configurar(m){
 configurarCodigo(m);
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
   if(ativo)box.innerHTML=resumo([m])+'<small>Use Registrar entrada no cartão para acrescentar saldo.</small>';
   else add();
 }
 c.onchange=mostrar;el('pp-adicionar').onclick=add;mostrar();
}
function cadastro(m,q){
 if(!el('pp-controle').checked){L.exigir(!m?.lotes,'Não é possível desativar lotes já vinculados.');return codigoCadastro(m)}
 const faixas=[...el('pp-ativos').querySelectorAll('[data-dias]')].map(f=>Number(f.value));
 L.exigir(faixas.every(d=>Number.isInteger(d)&&d>=0&&d<=730)&&faixas[0]>faixas[1]&&faixas[1]>faixas[2],'Informe os prazos de alerta em ordem decrescente.');
 const lotes=m?.lotes||[...el('pp-linhas').querySelectorAll('[data-linha]')].map(coletar);
 if(m)L.exigir(Number(m.quantidade)===q,'Confira o saldo físico atual antes de ativar os lotes.');
 L.conferir({quantidade:q,lotes});
 return {lotes,faixas,...codigoCadastro(m)};
}
// O aviso de validade independe de haver uma sugestão de troca.
// Não comparar materiais pela descrição nem escolher lotes pela numeração.
function avisoDeValidade(aviso,m,lotes,sel,atualizar){
 const inicial=lotes.find(l=>l.codigo===sel.value);
 const primeiro=lotes[0];
 const hoje=L.dia();
 const trocar=inicial&&primeiro.validade<inicial.validade;
 const prioridade=trocar?primeiro:inicial;
 aviso.replaceChildren();
 aviso.hidden=true;
 if(!prioridade)return;
 const proximo=l=>L.situacao(l,m.faixas,hoje)!=='Regular';
 if(!trocar&&!proximo(prioridade))return;

 const nome=l=>/^lote\b/i.test(l.codigo)?l.codigo:'Lote '+l.codigo;
 const prazo=l=>{
   const dias=(Date.parse(l.validade)-Date.parse(hoje))/86400000;
   if(dias===0)return 'vence hoje ('+L.exibir(l.validade)+')';
   if(dias===1)return 'vence amanhã ('+L.exibir(l.validade)+')';
   return 'vence em '+L.exibir(l.validade);
 };
 const titulo=document.createElement('strong');
 const outros=lotes.filter(l=>l!==prioridade&&proximo(l));
 const empate=outros.some(l=>l.validade===prioridade.validade);
 titulo.textContent=trocar
   ?nome(prioridade)+' vence primeiro em '+L.exibir(prioridade.validade)+' · saldo '+prioridade.saldo
   :nome(prioridade)+' '+prazo(prioridade)+(lotes.length>1&&!empate?'. Use este primeiro.':'.');
 aviso.append(titulo);
 function detalhe(l,alvo){
   const linha=document.createElement('div');
   linha.textContent=nome(l)+' '+prazo(l)+' · saldo '+l.saldo;
   alvo.append(linha);
 }
 if(outros.length)detalhe(outros[0],aviso);
 if(outros.length>1){
   const lista=document.createElement('details'),resumo=document.createElement('summary');
   resumo.textContent='Outros lotes próximos do vencimento ('+(outros.length-1)+')';
   lista.append(resumo);
   for(const l of outros.slice(1))detalhe(l,lista);
   aviso.append(lista);
 }
 if(trocar){
   const usar=document.createElement('button'),manter=document.createElement('button');
   usar.type=manter.type='button';
   usar.textContent='Usar '+nome(prioridade);
   manter.textContent='Manter '+nome(inicial);
   usar.onclick=()=>{sel.value=prioridade.codigo;atualizar();sel.focus()};
   manter.onclick=()=>{aviso.hidden=true;sel.focus()};
   aviso.append(usar,' ',manter);
 }
 aviso.hidden=false;
}
function selecao(m,qt,preferido='',individual=false){
 const box=document.createElement('div');box.className='pp-lote';box.dataset.plano=String(m.id);
 const disp=L.disponiveis(m),rot=l=>l.codigo+' · '+L.exibir(l.validade)+' · saldo '+l.saldo;
 box.innerHTML='<label>'+texto(m.nome)+' · Retirar primeiro de<select aria-label="Lote inicial">'+disp.map(l=>'<option value="'+texto(l.codigo)+'">'+texto(rot(l))+'</option>').join('')+'</select></label><div class="pp-aviso" role="status" aria-atomic="true" hidden></div><p aria-live="polite"></p>';
 const sel=box.querySelector('select'),aviso=box.querySelector('.pp-aviso');
 if(L.pendente(m)){
   const recado=document.createElement('div');recado.className='pp-pendente';
   recado.textContent=L.pendente(m)+' a conferir · bloqueado para saída';box.prepend(recado);
   if(!disp.length){sel.disabled=true;sel.append(new Option('Sem lote disponível',''))}
 }
 if(disp.some(l=>l.codigo===preferido))sel.value=preferido;
 const conferirCartoes=individual?comparar(m,sel,atualizar):null;
 function atualizar(){
   if(conferirCartoes?.()){aviso.replaceChildren();aviso.hidden=true}
   else avisoDeValidade(aviso,m,disp,sel,atualizar);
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
 for(const k of ['pp-cartoes','pp-comparacao']){
  const area=el(k);area.replaceChildren();area.hidden=true;area.conferir=null;
 }
 if(!m.lotes)return;
 try{cartoes(m);const t=selecao(m,()=>Number(q.value),preferido,true);box.append(t);q.oninput=t.prev}catch{box.textContent='Confira a composição do estoque por lote.'}
}
function obter(m,n,raiz){
 if(!m?.lotes)return null;
 const box=[...raiz.querySelectorAll('[data-plano]')].find(x=>x.dataset.plano===String(m.id));
 L.exigir(box?.dataset.confirmado,'Confira a quantidade e os lotes disponíveis.');
 const plano=JSON.parse(box.dataset.confirmado);
 L.aplicar(m,n,plano);return plano;
}
function retirada(m,n){
 el('pp-comparacao').conferir?.(m);
 return obter(m,n,el('pp-retirada'));
}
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
function botaoRegularizar(m,podeEditar){
 const q=L.pendente(m);
 if(!Number.isSafeInteger(q)||q<1)return '';
 return (m.lotes?'<div class="pp-pendente">'+q+' a conferir · bloqueado para saída</div>':'')+
  (podeEditar?'<button type="button" class="pp-link pp-regularizar" data-regularizar="'+texto(m.id)+'">Regularizar estoque existente</button>':'');
}
function regularizar(m){
 const u=window.acessoSeguro?.atual(),pode=()=>u&&u===window.acessoSeguro?.atual()&&window.auth.pode('editar_materiais');
 if(!pode())return;
 const saldo=L.pendente(m),versao=L.versao(m);
 if(!Number.isSafeInteger(saldo)||saldo<=0)return;
 const d=document.createElement('dialog');d.id='pp-regularizar';
 d.setAttribute('aria-labelledby','pp-r-titulo');
 d.innerHTML='<form><h3 id="pp-r-titulo">Regularizar estoque existente</h3><b class="pp-r-nome"></b>'+
 '<div class="pp-grade pp-r-resumo"><div>Saldo físico<b></b></div><div>A conferir<b></b></div></div>'+
 '<p>Informe os lotes que já estão na obra. Deixe a validade em branco se não souber. O saldo sem identificação ou validade fica bloqueado para retiradas e kits.</p>'+
 '<div class="pp-r-linhas"></div><button type="button" class="pp-link pp-r-add">+ Adicionar lote</button>'+
 '<div class="pp-r-total" role="status"></div><p role="alert"></p><div class="pp-r-acoes"><button class="btn btn-secondary" type="button">Cancelar</button><button class="btn btn-primary" type="submit">Salvar conferência</button></div></form>';
 const f=d.querySelector('form'),lista=f.querySelector('.pp-r-linhas'),msg=f.querySelector('[role=alert]'),retorno=f.querySelector('[role=status]'),b=f.querySelector('[type=submit]');
 f.querySelector('.pp-r-nome').textContent=m.nome;
 f.querySelectorAll('.pp-r-resumo b').forEach((a,i)=>a.textContent=i?saldo:m.quantidade);
 const add=f.querySelector('.pp-r-add');
 function incluir(l={}){
   const r=document.createElement('div');r.className='pp-lote';
   r.innerHTML='<div class="pp-grade"><label>Lote<input required maxlength="48"></label><label>Quantidade<input type="number" inputmode="numeric" required min="1" step="1"></label><label>Validade<input type="date"></label><label>Local no estoque<input maxlength="60"></label></div><button type="button">Remover lote</button>';
   const [cod,n,dt,local]=r.querySelectorAll('input');
   cod.value=l.codigo||'';n.value=l.saldo||'';n.max=saldo;local.value=l.local||'';
   r.querySelector('button').onclick=()=>{r.remove();atualizar()};
   r.ler=()=>({codigo:cod.value.trim(),saldo:Number(n.value),validade:dt.value,local:local.value.trim()});
   lista.append(r);return cod;
 }
 const parcelas=()=>Array.from(lista.children,r=>r.ler());
 let envio=false;
 function atualizar(){
   if(envio)return;
   msg.textContent='';
   const ps=parcelas(),usado=ps.reduce((s,p)=>s+p.saldo,0);
   const livre=saldo-usado,retido=livre+ps.reduce((s,p)=>s+(!p.validade||!p.codigo?p.saldo:0),0);
   b.disabled=livre<0;
   retorno.textContent=livre<0?'Excede o saldo em '+(-livre)+'.':'Sem lote: '+livre+' · A conferir após salvar: '+retido;
   b.textContent=retido===saldo?'Salvar e bloquear saldo pendente':'Salvar conferência';
 }
 for(const l of m.lotes||[])if(l.pendente&&l.codigo)incluir(l);
 if(!lista.childElementCount)incluir();
 add.onclick=()=>{incluir().focus();atualizar()};
 f.oninput=atualizar;atualizar();
 const cancelar=f.querySelector('.pp-r-acoes [type=button]');
 cancelar.onclick=()=>{if(!envio)d.close()};
 d.oncancel=e=>{if(envio)e.preventDefault()};
 const observar=new MutationObserver(()=>{if(!pode()||!document.body.classList.contains('autorizado'))d.close()});
 observar.observe(document.body,{attributes:true,attributeFilter:['class','hidden']});
 d.onclose=()=>{observar.disconnect();d.remove()};
 f.onsubmit=async e=>{
   e.preventDefault();if(envio||!pode())return;
   try{
     const rows=parcelas(),lotes=L.regularizar(m,rows);
     if(L.pendente({lotes})===saldo&&!confirm('Todo o saldo a conferir continuará bloqueado para saídas até você informar lote e validade. Confirmar?'))return;
     envio=true;f.querySelectorAll('button,input').forEach(i=>i.disabled=true);
     msg.textContent='';retorno.textContent='Salvando conferência…';
     const salvo=await window.__fb.regularizarEstoque(m.id,versao,rows,chave());
     if(!pode())return;
     const appM=window.appMateriais;
     appM.materiais=appM.materiais.map(x=>x.id===m.id&&L.versao(x)===versao?{...x,lotes:salvo.lotes,conferencia:salvo.conferencia,dataAtualizacao:salvo.dataAtualizacao}:x);
     d.close();appM.buscarMateriais();window.appPainelMateriais?.renderizar();
     window.app.mostrarAlerta('Saldo preservado. Restam '+L.pendente(salvo)+' a conferir.','success');
   }catch(e){
     envio=false;f.querySelectorAll('button,input').forEach(i=>i.disabled=false);atualizar();
     msg.textContent=e.code==='kit/validation'?e.message:'Sem confirmação. Confira a conexão e atualize o estoque antes de repetir.';
   }
 };
 document.body.append(d);d.showModal();
}
document.addEventListener('click',ev=>{
 const b=ev.target.closest?.('#materiaisContainer [data-regularizar]');
 if(!b||el('pp-regularizar'))return;
 const m=estoque().find(x=>String(x.id)===b.dataset.regularizar);
 if(m)regularizar(m);
});

function entrada(x){
 const u=window.acessoSeguro.atual();if(!u||!window.auth.pode('editar_materiais'))return;
 const d=el('pp-entrada'),form=d.querySelector('form'),box=el('pp-recibo'),aviso=el('pp-erro-entrada');
 const operacao=chave();aviso.textContent='';box.replaceChildren();
 d.querySelector('h3').textContent='Entrada de '+x.nome;
 const b=form.querySelector('[type=submit]');b.disabled=false;
 const saldo=document.createElement('p');
 saldo.textContent='Saldo atual: '+x.quantidade+' un.';
 box.append(saldo);
 if(x.lotes){
  const row=linha();
  row.querySelector('[data-k=saldo]').parentElement.firstChild.textContent='Quantidade recebida *';
  row.querySelector('[data-k=validade]').min=L.dia();
  box.append(row);
 }else{
  const label=document.createElement('label');
  label.innerHTML='Quantidade recebida *<input type="number" min="1" step="1" required>';
  box.append(label);
  const dica=document.createElement('p');
  dica.textContent='Este cartão está sem controle por lote. Para lançar com validade, ative essa opção em Editar e identifique o saldo atual antes da entrada.';
  box.append(dica);
  if(Number(x.quantidade)>0){
   const editar=document.createElement('button');
   editar.type='button';editar.textContent='Configurar lotes';
   editar.onclick=()=>{
    if(b.disabled||window.acessoSeguro.atual()!==u)return;
    d.close();window.appMateriais.abrirModalEditar(x.id);
    if(!el('pp-controle').checked)el('pp-controle').click();
    destacar(el('pp-controle'));
   };box.append(editar);
  }
 }
 const qtd=box.querySelector('[data-k=saldo]')||box.querySelector('input');
 const fim=document.createElement('p');fim.setAttribute('aria-live','polite');box.append(fim);
 qtd.oninput=()=>{
  const n=Number(qtd.value);
  fim.textContent=Number.isSafeInteger(n)&&n>0?'Saldo após a entrada: '+(Number(x.quantidade)+n)+' un.':'';
 };
 form.onsubmit=async e=>{
   e.preventDefault();if(b.disabled||window.acessoSeguro.atual()!==u||!window.auth.pode('editar_materiais'))return;
   b.disabled=true;
   try{
     const l=x.lotes?coletar(box):null;
     const salvo=await window.__fb.receberMaterial(x.id,String(x.origem||''),l?l.saldo:Number(box.querySelector('input').value),l,operacao);
     if(window.acessoSeguro.atual()!==u)return;
     const appM=window.appMateriais;appM.materiais=appM.materiais.map(m=>m.id===x.id?{...m,quantidade:salvo.quantidade,dataAtualizacao:salvo.dataAtualizacao||m.dataAtualizacao,...(salvo.lotes?{lotes:salvo.lotes}:{})}:m);
     appM.buscarMateriais();d.close();window.app.mostrarAlerta('Entrada registrada.','success');
   }catch(err){aviso.textContent=err.code==='kit/validation'?err.message:'Confira o estoque e a rede. Tente novamente nesta janela.'}
   finally{b.disabled=false}
 };d.querySelector('.btn-group [type=button]').onclick=()=>d.close();d.showModal();
}
window.Validade={botaoRegularizar,codigo,cadastro,configurar,abrirRetirada,retirada,kit,planos,resumo,entrada,selo};
})();
