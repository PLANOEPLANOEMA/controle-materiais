// Um único módulo de consulta para o painel e para a Engenharia. Sem campos de escrita.
((root)=>{
'use strict';
const norm=t=>String(t??'').normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().trim();
const esc=t=>String(t??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const num=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:6}):'—';
const hora=x=>new Date(x).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
const quando=(x,h='')=>!x?'—':/^\d{4}-\d\d-\d\d$/.test(x)?x.split('-').reverse().join('/')+' '+h:/^\d\d\/\d\d\/\d{4}/.test(x)?x+' '+h:Number.isFinite(Date.parse(x))?hora(x):'—';
const pend=s=>['Em Aberto','Parcial'].includes(s);
const risco=s=>['Excedido','Esgotado','Crítico','Sem saldo','Abaixo do mínimo','No mínimo','Cobertura curta'].includes(s);
const modulos=(o,engenharia)=>{
 const rom=['Romaneios','Material|Empresa|Data|Quantidade|Situação',o.romaneios.slice().sort((a,b)=>Number(pend(b.status))-Number(pend(a.status))).map(r=>Object.assign([r.material,r.empresa,quando(r.data,r.horario),num(r.quantidade),r.status],{anexo:engenharia?r.anexo:null})),num(o.romaneios.filter(r=>pend(r.status)).length)+' pendentes','romaneios'];
 if(engenharia)return [rom];
 const {mat,mov,alertas}=root.RelatorioObra.calcular(o);
 return [
 ['Equipamentos','Equipamento|Locadora|Locação|Vínculo',o.equipamentos.map(e=>[e.nome,e.locadora,quando(e.data),e.situacao]),'Locações cadastradas','equipamentos'],
 ['Empréstimos','Equipamento|Data de entrega|Situação',o.emprestados.map(e=>[e.nome,quando(e.data,e.horario),'Em uso']),'Em uso','emprestados'],
 rom,
 ['Estoque','Material|Unidade|Saldo|Mínimo|Situação',mat.map(m=>[m.nome,m.unidade,num(m.quantidade),num(m.minimo),m.status]),num(alertas.length)+' em atenção','materiais'],
 ['Movimentações','Material|Data|Quantidade|Tipo',mov.map(m=>[m.materialNome||o.materiais[m.indice]?.nome,quando(m.dataHora),num(m.quantidade),({entrada:'Entrada',saida:'Saída'})[m.tipo]||m.tipo||'Sem tipo']),'Mais recentes primeiro','movimentos'],
 ['Contratos','Contrato|Fornecedor|Início|Situação',o.contratos.map(c=>[c.nome,c.fornecedor,quando(c.data),c.situacao||'Sem apuração']),'Sem valores financeiros','contratos'],
 ['Saldos por NF','Material|Unidade|Contrato|Lançado|Saldo|Situação',o.saldos.map(s=>[s.nome,s.unidade,num(s.contrato),num(s.usado),num(s.saldo),s.status]),'Quantidades contratadas','saldos']
 ];
};
const css=`
:host{display:block;font:15px/1.4 "Segoe UI",Arial,sans-serif;color:#163450;--blue:#15477c}
*{box-sizing:border-box}button,input,select{font:inherit;color:inherit;min-width:0}
button,summary,select{cursor:pointer}button,input,select{padding:10px 14px;background:white;border:1px solid #c8d6e4;border-radius:9px}
button{font-weight:600}button:disabled{opacity:.5;cursor:default}button:hover:not(:disabled){background:#e4effb}button:focus-visible,summary:focus-visible,input:focus,select:focus{outline:3px solid #68acda}
header{background:#103760;color:white;display:flex;gap:16px;align-items:center;padding:21px 25px}header p{color:#cde0f7;margin:4px 0 0;font-size:13px}
header strong{font-size:22px;line-height:1.15}header div{flex:1;min-width:0;overflow-wrap:anywhere}header button{background:transparent;border-color:#ffffff5c;color:#fff}header button:hover:not(:disabled){background:#245989}
main{padding:18px 24px;background:#f2f6fb}nav,.filtros,footer,.geral{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
nav{margin-bottom:14px}nav button:first-child{background:var(--blue);color:white}nav button:first-child:hover{background:#165a93}
.geral{margin-bottom:14px}.geral input,.filtros input{flex:1 1 200px}select{max-width:100%}
details{border-radius:12px;background:#fff;border:1px solid #d9e3ed;margin:8px 0;overflow:hidden}
summary{display:grid;grid-template-columns:18px 1fr auto 85px;align-items:center;gap:12px;padding:15px 18px;list-style:none;font-weight:650;color:#133d69}
summary::-webkit-details-marker{display:none}summary:before{content:"";border-right:2px solid currentColor;border-bottom:2px solid currentColor;width:7px;height:7px;transform:rotate(-45deg)}
details[open] summary:before{transform:rotate(45deg)}summary:hover,details[open] summary{background:#e9f3ff}
summary span{color:#527089;font-weight:400;font-size:13px}summary em{font:700 17px "Segoe UI",Arial;text-align:right;color:#14639e}
article{padding:12px 17px 17px;overflow-wrap:anywhere}p{margin:.55em 0;color:#516d84;font-size:13px}
table{border-collapse:collapse;width:100%;margin:14px 0;text-align:left;table-layout:fixed;font-size:14px}
th,td{padding:10px 8px;border-bottom:1px solid #e5ebf2}th{color:#506b83;font-size:12px}td:first-child{font-weight:600}
td.alerta{color:#a94c10;font-weight:600}footer{justify-content:flex-end}footer span{flex:1;font-size:13px}footer button{padding:8px 10px}
 .resumos{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin-bottom:12px}
.resumos div{border:1px solid #d7e3ed;background:white;border-radius:10px;padding:10px 12px;font-size:13px;color:#486481;overflow-wrap:anywhere}
.resumos strong{display:block;color:#123c6a;font-size:22px}.resumos div:last-child strong{color:#007a66}
[data-foto]{padding:7px 10px;white-space:nowrap;color:#10487d;font-size:14px;background:#edf6ff}
dialog{margin:auto;padding:0;border:0;color:#163450;border-radius:14px;width:min(780px,94vw);max-height:90dvh;overflow:auto}
dialog::backdrop{background:#071932bc}dialog header{position:sticky;top:0;z-index:1;padding:12px;justify-content:space-between}
dialog section{overflow:auto;max-height:70dvh}dialog img{display:block;width:100%;cursor:zoom-in}dialog img.ampliada{width:210%;cursor:zoom-out}
dialog p{padding:12px;margin:0}dialog [hidden]{display:none}
@media(max-width:620px){.resumos{grid-template-columns:1fr 1fr}.resumos div{font-size:12px;padding:8px}.resumos strong{font-size:20px}}
output{display:block;color:#94293a}
@media(max-width:620px){header{padding:15px;gap:8px}main{padding:10px}header strong{font-size:18px}header button{font-size:13px}summary{grid-template-columns:14px 1fr auto;gap:3px 8px;padding:12px}summary span{grid-column:2;grid-row:2}summary em{grid-column:3;grid-row:1/3;font-size:15px}article{padding:10px}input,select{font-size:16px;width:100%}nav{gap:5px}nav button{padding:10px;font-size:13px;flex:auto}table,tbody{display:block}thead{display:none}tr{display:block;padding:8px 0;border-top:1px solid #dce6f2}td{display:grid;grid-template-columns:32% 1fr;gap:10px;padding:3px 0;border:0}td:before{content:attr(data-c);font-weight:400;color:#587186;font-size:12px}}
`;
function montar(host,o,{engenharia=false,verFoto,fechar,exportar,valida=()=>true}={}){
 const rootEl=host.attachShadow({mode:'open'}),somente=engenharia,mod=modulos(o,engenharia),stamp=hora(o.horaResumo||o.horaConsulta);
 rootEl.innerHTML=`<style>${css}</style><header><div><strong>${somente?'Gerenciar Registros':esc(o.nome)+' · '+esc(o.codigo||o.id)}</strong><p>${somente?esc(o.nome)+' · Somente leitura':o.copia?'Cópia da obra':o.horaResumo?'Resumo da supervisão':'Consulta da gerência'} · ${esc(stamp)} (Brasília)</p></div>${fechar?'<button id="fechar">Fechar</button>':''}</header><main>
 ${!somente&&exportar?'<nav><button data-t="excel">Baixar Excel</button></nav><output role="alert"></output>':''}
 ${somente?'':'<div class="geral"><input id="geral" aria-label="Pesquisar em todas as áreas" type="search" placeholder="Pesquisar em todas as áreas"><button id="limpar">Limpar</button></div>'}
 ${somente&&o.totais?'<div class="resumos">'+['Total de itens','Empresas','Tipos de material','Concluídos'].map((v,i)=>'<div>'+v+'<strong>'+num(o.totais[i])+'</strong></div>').join('')+'</div>':''}
 ${somente&&o.romaneios.some(r=>r.anexo===undefined)?'<p>Para atualizar os anexos, peça à gerência que atualize o Painel Geral.</p>':''}
 <div id="modulos"></div><p>${somente?'A lista acompanha as atualizações de romaneios da obra.':'As setas abrem cada área. A busca mostra até 8 resultados por vez. O Excel inclui todos os registros disponíveis da obra.'}</p></main>`;
 const $=s=>rootEl.querySelector(s);
 if(fechar)$('#fechar').onclick=fechar;
 rootEl.querySelectorAll('[data-t]').forEach(b=>b.onclick=async()=>{
   if(!valida())return fechar?.();
   const botoes=rootEl.querySelectorAll('[data-t]');botoes.forEach(v=>v.disabled=true);$('output').textContent='';
   try{await exportar(b.dataset.t)}catch{$('output').textContent='Não foi possível exportar. Atualize a obra e tente de novo.'}
   finally{botoes.forEach(v=>v.disabled=false)}
 });
 async function visualizar(row){
  if(!somente||!valida()||!row?.anexo||!verFoto)return;
  const d=document.createElement('dialog');
  d.setAttribute('aria-label','Foto do romaneio');
  d.innerHTML='<header><div></div><button type="button">Fechar foto</button></header><p role="status">Carregando foto…</p><section><img alt="Foto do romaneio" hidden></section>';
  const img=d.querySelector('img'),msg=d.querySelector('p');
  d.querySelector('header div').textContent=row[0]+' · '+row[1];
  d.querySelector('button').onclick=()=>d.close();
  d.onclose=()=>{img.removeAttribute('src');d.remove()};
  rootEl.append(d);d.showModal();
  try{
   const foto=await verFoto(row.anexo);
   if(!d.open||!valida())return d.close();
   img.src=foto;await img.decode();
   if(!d.open||!valida())return d.close();
   msg.textContent='Toque na foto para ampliar ou reduzir.';
   img.hidden=false;img.onclick=()=>img.classList.toggle('ampliada');
  }catch{if(d.open)msg.textContent='Não foi possível abrir a foto. Confira a conexão e atualize os registros.'}
 }
 const areas=mod.map(([titulo,colunas,linhas,dica,k])=>{
   const ds=document.createElement('details'),ausente=o.ausentes?.includes(k),labels=colunas.split('|');
   const indice=linhas.map(row=>norm(row.join(' '))),estados=[...new Set(linhas.map(row=>row.at(-1)))].filter(Boolean);
   ds.innerHTML=`<summary>${titulo}<span>${ausente?'Dados indisponíveis':esc(dica)}</span><em></em></summary><article><div class="filtros"><input type="search" aria-label="Pesquisar em ${titulo}" placeholder="Pesquisar em ${titulo.toLowerCase()}"><select aria-label="Filtrar ${titulo}"><option value="">${k==='movimentos'?'Todos os tipos':'Todas as situações'}</option>${estados.map(s=>`<option>${esc(s)}</option>`).join('')}</select></div><div class="saida"></div></article>`;
   $('#modulos').append(ds);
   const find=s=>ds.querySelector(s),input=find('input'),sel=find('select'),saida=find('.saida');let pag=0,idx=[];
   function mostrar(){
     if(!ds.open||!valida()){saida.replaceChildren();return}
     const a=pag*8,total=idx.length;
     if(!total){saida.innerHTML='<p role="status">'+(ausente?'Dados indisponíveis na origem.':linhas.length?'Nenhum resultado. Revise a pesquisa ou os filtros.':'Sem registros nesta área.')+'</p>';return}
     saida.innerHTML=`<table><thead><tr>${labels.map(v=>'<th>'+v+'</th>').join('')}${somente?'<th>Anexo</th>':''}</tr></thead><tbody>${idx.slice(a,a+8).map(i=>'<tr>'+linhas[i].map((v,j)=>`<td data-c="${labels[j]}" class="${j===labels.length-1&&(pend(v)||risco(v))?'alerta':''}">${esc(v||'—')}</td>`).join('')+(somente?'<td data-c="Anexo">'+(linhas[i].anexo&&verFoto?'<button type="button" data-foto="'+i+'">Ver foto</button>':linhas[i].anexo===null?'Sem anexo':'A atualizar')+'</td>':'')+'</tr>').join('')}</tbody></table><footer><span role="status">${a+1}–${Math.min(total,a+8)} de ${num(total)}</span>${total>8?`<button id="ant" ${pag?'':'disabled'}>Anterior</button><button id="prox" ${a+8<total?'':'disabled'}>Próxima</button>`:''}</footer>`;
     saida.querySelectorAll('[data-foto]').forEach(b=>b.onclick=()=>visualizar(linhas[Number(b.dataset.foto)]));
     for(const [id,v] of [['ant',-1],['prox',1]])if(find('#'+id))find('#'+id).onclick=()=>{pag+=v;mostrar();find('summary').scrollIntoView({block:'start'})};
   }
   function filtrar(limpar=false){
     if(limpar){input.value='';sel.value=''}
     pag=0;idx=[];
     const words=norm(($('#geral')?.value||'')+' '+input.value).split(/\s+/).filter(Boolean);
     indice.forEach((v,i)=>{if((!sel.value||linhas[i].at(-1)===sel.value)&&words.every(w=>v.includes(w)))idx.push(i)});
     find('em').textContent=ausente?'—':num(idx.length);
     mostrar();return idx.length;
   }
   ds.ontoggle=mostrar;input.oninput=sel.onchange=()=>filtrar();ds.open=!!somente;filtrar();return {ds,filtrar};
 });
 if(!somente){
   $('#geral').oninput=()=>{let ativa=false;for(const {ds,filtrar} of areas){const n=filtrar(true);ds.open=!!(n&&!ativa&&norm($('#geral').value));ativa||=ds.open}};
   $('#limpar').onclick=()=>{$('#geral').value='';$('#geral').oninput();$('#geral').focus()};
 }
}
function abrir(o,valida,engenharia=false,verFoto){
 if(!valida())throw Error();
 const d=document.createElement('dialog'),host=document.createElement('div');
 d.setAttribute('aria-label',engenharia?'Gerenciar Registros':'Relatório da obra');
 d.style.cssText='padding:0;border:0;border-radius:16px;max-height:90dvh;width:min(940px,96vw);max-width:96vw;overflow:auto;margin:auto;box-shadow:0 0 0 100vmax #081e3677;z-index:999999';
 d.append(host);document.body.append(d);
 const fechar=()=>{d.close();d.remove()};
 const confere=()=>d.isConnected&&valida();
 const timer=setInterval(()=>{if(!confere())fechar()},800);
 d.onclose=()=>{clearInterval(timer);d.remove()};
 try{montar(host,o,{engenharia,verFoto,fechar,valida:confere,exportar:t=>root.RelatorioObra.baixar(o,confere,t)});d.showModal()}
 catch(e){clearInterval(timer);d.remove();throw e}
}
root.ConsultaObra=Object.freeze({abrir,montar,modulos});
})(globalThis);
