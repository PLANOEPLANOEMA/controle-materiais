// Interface da obra. O servidor sempre confere novamente o destino ao gravar.
(()=>{
'use strict';
const el=id=>document.getElementById(id);
const pessoa=()=>window.acessoSeguro?.atual();
const fb=()=>window.__fb;
const api=()=>fb().liberacoes;
const esc=v=>String(v??'').replace(/[<>&"']/g,t=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[t]));
const hora=v=>v?.toDate?v.toDate().toLocaleString('pt-BR'):v?new Date(v).toLocaleString('pt-BR'):'';
const falha=e=>e?.code==='kit/validation'?e.message:'Não foi possível confirmar no servidor. Verifique a conexão e a permissão da obra.';
function janela(titulo,s){
 const d=document.createElement('dialog');
 d.className='pp-obra';d.setAttribute('aria-label',titulo);
 d.innerHTML='<div class="pp-top"><div><small>'+esc(s.obraNome||s.obra)+'</small><h2>'+esc(titulo)+'</h2></div><button type="button" class="pp-fechar" aria-label="Fechar">×</button></div><div class="pp-conteudo"></div><p class="pp-msg" role="alert"></p>';
 const corpo=d.querySelector('.pp-conteudo'),msg=d.querySelector('.pp-msg');
 let enviando=false;
 d.querySelector('.pp-fechar').onclick=()=>{if(!enviando)d.close()};
 d.oncancel=e=>{if(enviando)e.preventDefault()};
 const ativo=()=>d.open&&s===pessoa()&&document.body.classList.contains('autorizado');
 const tratar=async tarefa=>{
  if(enviando||!ativo())return;
  try{
   enviando=true;msg.textContent='';d.setAttribute('aria-busy','true');
   await tarefa();
  }catch(e){if(ativo())msg.textContent=falha(e)}
  finally{enviando=false;d.removeAttribute('aria-busy')}
 };
 const obs=new MutationObserver(()=>{if(!ativo())d.close()});
 obs.observe(document.body,{attributes:true,attributeFilter:['class','hidden']});
 d.onclose=()=>{obs.disconnect();d.remove()};
 document.body.append(d);d.showModal();
 return {d,corpo,msg,ativo,tratar};
}
const valor=id=>el('baixaKit'+id).value.trim();
const quantidade=()=>Number(valor('Quantidade'));
const leitura=()=>[valor('Selecionado'),valor('Torre'),valor('Piso')];
const assinatura=()=>JSON.stringify([...leitura(),quantidade()]);
function anterior(r){
 const a=r.ultima;
 return '<strong>Retirada anterior · '+esc(a.kitNome)+'</strong><p>'+esc(a.quantidade)+' kit(s) · '+esc(a.responsavel)+' · '+esc(hora(a.dataHora))+'</p><small>Registrada por '+esc(a.nome)+' · '+esc(a.motivo)+'</small>';
}
let conferido=null,seq=0,tempo;
function limpar(){
 seq++;clearTimeout(tempo);conferido=null;
 el('pp-local-kit').textContent='Informe torre e pavimento para conferir a retirada.';
}
function trilha(box,r){
 const b=document.createElement('button');b.className='pp-link';b.type='button';b.textContent='Histórico do destino';
 b.onclick=async()=>{
  b.disabled=true;
  try{
   const itens=await api().trilhaKit(r);
   const lista=document.createElement('ol');
   for(const i of itens){
    const li=document.createElement('li');
    li.textContent=[hora(i.quando),i.autor,i.situacao,i.situacao==='utilizado'?i.ultima.quantidade+' kit(s) · '+i.ultima.responsavel:i.parecer||i.solicitacao.motivo].join(' · ');
    lista.append(li);
   }
   b.replaceWith(lista);
  }catch(e){b.textContent=falha(e);b.disabled=false}
 };
 box.append(b);
}
function iniciar(p){
 limpar();
 if(p){
  el('baixaKitTorre').value=p.destino?.torre||'';
  el('baixaKitPiso').value=p.destino?.pavimento||'';
  el('pp-local-kit').textContent='Tentativa guardada. Reenvie a mesma operação para conferir a resposta.';
 }
}
async function verificar(){
 limpar();
 const n=seq,s=pessoa(),a=assinatura(),box=el('pp-local-kit');
 if(leitura().some(v=>!v)||!quantidade())return;
 box.textContent='Consultando o destino na obra…';
 try{
  const local=await api().consultarLocal(...leitura());
  if(n!==seq||a!==assinatura()||s!==pessoa())return;
  const r=local.estado;
  box.innerHTML='<div class="pp-faixa"><b>Torre '+esc(local.torre)+' · Pavimento '+esc(local.pavimento)+'</b></div>'+(r?anterior(r):'Primeira baixa registrada para este destino.');
  if(r&&(api().administradorLocal(s)||s.geral))trilha(box,r);
  if(api().podeRetirar(s,r,quantidade())){
   conferido={a,local};
   if(r)box.insertAdjacentHTML('beforeend','<p class="pp-ok">Aprovada uma retirada adicional de '+esc(r.solicitacao.quantidade)+' kit(s).</p>');
   return;
  }
  if(r.situacao==='pendente'||r.situacao==='aprovado'){
   box.insertAdjacentHTML('beforeend','<p>'+esc(r.situacao==='pendente'?'Aguardando Administração':'Autorizado somente para o solicitante e a quantidade informada')+' · '+esc(r.solicitacao.nome)+' · '+esc(r.solicitacao.quantidade)+' kit(s)</p>');
   return;
  }
  if(r.situacao==='recusado')box.insertAdjacentHTML('beforeend','<p>Solicitação recusada. '+esc(r.parecer)+'</p>');
  box.insertAdjacentHTML('beforeend','<p>Nova baixa bloqueada. Solicite uma exceção à Administração da obra.</p><label>Justificativa<textarea rows="2" maxlength="500" placeholder="Por que precisa repetir a retirada?"></textarea></label><button class="btn btn-secondary" type="button">Solicitar autorização</button><div role="alert"></div>');
  const btn=box.querySelector('.btn-secondary');
  btn.onclick=async()=>{
   if(n!==seq||a!==assinatura()||s!==pessoa())return;
   btn.disabled=true;
   try{
    await api().solicitarKit(local,quantidade(),box.querySelector('textarea').value);
    if(n===seq&&s===pessoa())await verificar();
   }catch(e){if(n===seq){btn.disabled=false;box.querySelector('[role=alert]').textContent=falha(e)}}
  };
 }catch(e){if(n===seq)box.textContent=falha(e)}
}
function conferir(){
 if(!conferido||conferido.a!==assinatura()||conferido.local.uid!==pessoa()?.uid||conferido.local.obra!==pessoa()?.obra){
  el('pp-local-kit').scrollIntoView({block:'center'});
  if(!el('pp-local-kit').querySelector('strong'))verificar();
  throw {message:'Consulte o destino e confira a liberação antes de confirmar.'};
 }
 const {estado,...d}=conferido.local;return {...d,versao:estado?.versao||''};
}
function painel(){
 const s=pessoa();
 if(!s||!api().administradorLocal(s))return;
 const {corpo,msg,ativo,tratar}=janela('Autorizações de kits',s);
 async function atualizar(){
  corpo.textContent='Buscando solicitações…';
  const itens=await api().pedidosKit();if(!ativo())return;
  corpo.innerHTML='<div class="pp-faixa"><b>'+itens.length+' pendente(s)</b><button type="button" class="pp-link">Atualizar</button></div>';
  corpo.querySelector('button').onclick=()=>tratar(atualizar);
  for(const r of itens){
   const row=document.createElement('article');row.className='pp-box';
   row.innerHTML='<h3>Torre '+esc(r.torre)+' · Pavimento '+esc(r.pavimento)+'</h3>'+anterior(r)+'<hr><b>'+esc(r.solicitacao.nome)+' solicitou '+esc(r.solicitacao.quantidade)+' kit(s)</b><small>'+esc(hora(r.quando))+'</small><p>'+esc(r.solicitacao.motivo)+'</p><label>Parecer opcional<input maxlength="300"></label><div class="pp-acoes"><button type="button" class="btn btn-primary">Aprovar uma vez</button><button type="button" class="btn btn-secondary">Recusar</button></div>';
   row.querySelectorAll('button').forEach((btn,i)=>btn.onclick=()=>tratar(async()=>{
    if(!confirm(i?'Recusar esta solicitação?':'Autorizar uma única retirada adicional?'))return;
    await api().decidirKit(r,i===0,row.querySelector('input').value);
    if(ativo()){await atualizar();msg.textContent=i?'Pedido recusado.':'Autorização concedida para uma retirada.'}
   }));
   trilha(row,r);corpo.append(row);
  }
 }
 tratar(atualizar);
}
function ativar(s){
 const pode=['admin','almoxarife'].includes(s.role),adm=pode&&s.role==='admin'&&!s.geral&&!s.supervisao;
 el('pp-kits-pedidos').hidden=!adm;
 el('pp-kits-pedidos').onclick=adm?painel:null;
 document.querySelectorAll('button[data-section="diario-obra"]').forEach(btn=>{
  btn.onclick=()=>{
   if(!podeDiario())return;
   window.app.showSection('diario-obra',el('pp-diario'));
   window.closeMobileMenu();
   window.scrollTo(0,0);
  };
 });
 for(const t of ['Selecionado','Torre','Piso','Quantidade']){
  const campo=el('baixaKit'+t);if(campo.dataset.vigilante)continue;campo.dataset.vigilante='1';campo.addEventListener(t==='Selecionado'?'change':'input',()=>{
   limpar();tempo=setTimeout(verificar,270);
  });
 }
}
window.ObraCampo={podeDiario,abrirDiario,ativar,iniciar,verificar,conferir};



// Abertura e atualizações são independentes da conta que criou o registro.
async function fotoDiario(arquivo){
 if(!['image/jpeg','image/png','image/webp'].includes(arquivo.type))return arquivo;
 if(arquivo.size>22*1024*1024)throw {code:'kit/validation',message:'Escolha uma foto de até 22 MB.'};
 const url=URL.createObjectURL(arquivo);
 try{
  const img=new Image();
  await new Promise((ok,erro)=>{img.onload=ok;img.onerror=erro;img.src=url});
  const canvas=document.createElement('canvas'),escala=Math.min(1,1920/Math.max(img.naturalWidth,img.naturalHeight));
  canvas.width=Math.round(img.naturalWidth*escala);canvas.height=Math.round(img.naturalHeight*escala);
  const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
  const blob=await new Promise(ok=>canvas.toBlob(ok,'image/jpeg',0.83));
  if(!blob)throw Error();
  return new File([blob],'Foto.jpg',{type:'image/jpeg'});
 }finally{URL.revokeObjectURL(url)}
}
function podeDiario(){
 const s=pessoa();
 return !!s && !s.supervisao && ['admin','almoxarife'].includes(s.role);
}
function abrirDiario(){
 if(!podeDiario())return;
 const s=pessoa(),area=el('diario-obra');
 if(area.firstElementChild)return;
 const d=document.createElement('div');
 d.className='card pp-obra';
 d.innerHTML='<div class="diario-cab"><div><small>'+esc(s.obraNome||s.obra)+'</small><h2>Diário de Ocorrências</h2></div></div><p class="pp-msg" role="alert"></p><div class="pp-conteudo"></div>';
 area.append(d);
 const corpo=d.querySelector('.pp-conteudo'),msg=d.querySelector('.pp-msg');
 const ativo=()=>d.isConnected && area.classList.contains('active') && s===pessoa() && podeDiario() && document.body.classList.contains('autorizado');
 const obs=new MutationObserver(()=>{if(!ativo()){obs.disconnect();d.remove()}});
 obs.observe(document.body,{attributes:true,attributeFilter:['class','hidden']});
 obs.observe(area,{childList:true});
 async function tratar(tarefa){
  if(!ativo()||d.hasAttribute('aria-busy'))return;
  d.setAttribute('aria-busy','true');msg.textContent='';
  try{await tarefa()}catch(e){if(ativo()){
    msg.textContent=falha(e);
    if(corpo.textContent==='Consultando o Diário…'){
     corpo.innerHTML='<button class="pp-link" type="button">Tentar novamente</button>';
     corpo.firstChild.onclick=()=>tratar(listar);
    }
    msg.scrollIntoView({block:'center'});
   }}
  finally{d.removeAttribute('aria-busy')}
 }
 const db=fb().diarioObra;
 const filtros={busca:'',tipo:'',categoria:'',situacao:'',prioridade:'',de:'',ate:''};
 const opcoes=(lista,v)=>lista.map(t=>`<option ${t===v?'selected':''}>${esc(t)}</option>`).join('');
 const select=(nome,titulo,lista,v='',filtro=false)=>`<label>${titulo}<select name="${nome}">${filtro?'<option value="">Todos</option>':''}${opcoes(lista,v)}</select></label>`;
 const semAcento=v=>String(v).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
 const situa=r=>`<span class="pp-d-tag ${r.situacao==='Resolvido'?'pp-d-verde':r.prioridade==='Urgente'?'pp-d-vermelho':''}">${esc(r.situacao)} · ${esc(r.prioridade)}</span>`;
 const titulo=r=>`<span class="pp-d-tipo">${esc(r.tipo)} · ${esc(r.categoria)}</span><h3>${esc(r.titulo)}</h3>${situa(r)}<small>${esc(r.protocolo)}</small>`;
 const dataLocal=v=>{const t=v.toDate();return [t.getFullYear(),String(t.getMonth()+1).padStart(2,'0'),String(t.getDate()).padStart(2,'0')].join('-')};
 const volta=()=>'<button class="pp-link" type="button" data-voltar>← Registros</button>';
 function irLista(){corpo.querySelector('[data-voltar]').onclick=()=>tratar(listar)}
 async function listar(){
  corpo.textContent='Consultando o Diário…';window.scrollTo(0,0);
  const itens=await db.ler();if(!ativo())return;
  const categorias=[...new Set(itens.map(r=>r.categoria))].sort();
  const resumo=['',...db.situacoes].map((v,i)=>`<button type="button" data-estado="${esc(v)}" aria-pressed="false"><span>${['Todos','Abertos','Em andamento','Resolvidos'][i]}</span><strong>${v?itens.filter(r=>r.situacao===v).length:itens.length}</strong></button>`).join('');
  corpo.innerHTML=`<div class="diario-acoes"><button class="btn btn-primary" type="button" data-novo>＋ Novo registro</button><button class="pp-link" type="button" data-atualizar>↻ Atualizar</button></div>
  <div class="diario-resumo" role="group" aria-label="Filtrar por situação">${resumo}</div>
  <form class="pp-d-filtros">
   <label>Buscar no diário<input type="search" name="busca" value="${esc(filtros.busca)}" placeholder="Título, fornecedor ou NF"></label>
   <details><summary>Mais filtros</summary>
   <div class="pp-d-grid">${select('tipo','Tipo',db.tipos,filtros.tipo,true)}${select('categoria','Categoria',categorias,filtros.categoria,true)}
   ${select('prioridade','Prioridade',db.prioridades,filtros.prioridade,true)}${select('situacao','Situação',db.situacoes,filtros.situacao,true)}
   <label>Aberto a partir de<input type="date" name="de" value="${esc(filtros.de)}"></label>
   <label>Até<input type="date" name="ate" value="${esc(filtros.ate)}"></label></div></details><button class="pp-link" type="button" data-limpar hidden>Limpar filtros</button>
  </form><p role="status"></p><div class="pp-d-itens"></div>`;
  const form=corpo.querySelector('form'),lista=corpo.querySelector('.pp-d-itens');
  let limite=25;
  function filtrar(){
   for(const k of Object.keys(filtros))filtros[k]=form.elements.namedItem(k).value;
   const t=semAcento(filtros.busca.trim());
   const res=itens.filter(r=>{
    const dia=dataLocal(r.criado);
    return (!filtros.de||dia>=filtros.de)&&(!filtros.ate||dia<=filtros.ate)&&
     ['tipo','categoria','prioridade','situacao'].every(k=>!filtros[k]||filtros[k]===r[k])&&
     semAcento([r.protocolo,r.titulo,r.autor,r.tipo,r.categoria,...Object.values(r.vinculos)].join(' ')).includes(t);
   });
   corpo.querySelectorAll('[data-estado]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.estado===filtros.situacao)));
   form.querySelector('[data-limpar]').hidden=!Object.values(filtros).some(Boolean);
   corpo.querySelector('[role=status]').textContent=res.length?(res.length===1?'1 registro':res.length+' registros')+' · Atualizações mais recentes primeiro':'';
   lista.innerHTML=res.slice(0,limite).map((r,i)=>`<button class="pp-box" type="button" data-linha="${i}">
    <span class="pp-d-tipo">${esc(r.tipo)} · ${esc(r.categoria)}</span>
    <strong class="diario-titulo">${esc(r.titulo)}</strong>${situa(r)}
    <small>${esc([r.vinculos.fornecedor,r.vinculos.nf?'NF '+r.vinculos.nf:''].filter(Boolean).join(' · '))}</small>
    <small>Aberto por ${esc(r.autor)} · ${esc(hora(r.criado))}</small>
    <span class="diario-rodape">${esc(r.sequencia)} ${r.sequencia===1?'anotação':'anotações'} <b>Ver histórico →</b></span></button>`).join('');
   if(!res.length)lista.innerHTML='<div class="diario-vazio">'+(itens.length?'<strong>Nenhum registro encontrado</strong><p>Confira o termo de busca ou limpe os filtros.</p>':'<strong>Ainda não há registros nesta obra</strong><p>Use “Novo registro” para relatar uma avaria, acompanhar uma pendência ou deixar uma orientação para a equipe.</p>')+'</div>';
   lista.querySelectorAll('[data-linha]').forEach(btn=>btn.onclick=()=>tratar(()=>detalhes(res[Number(btn.dataset.linha)])));
   if(res.length>limite){
    const b=document.createElement('button');b.className='pp-link';b.textContent='Ver mais';b.onclick=()=>{limite+=25;filtrar()};lista.append(b);
   }
  }
  corpo.querySelectorAll('[data-estado]').forEach(b=>b.onclick=()=>{
   form.elements.situacao.value=b.dataset.estado;limite=25;filtrar();
  });
  form.onsubmit=e=>e.preventDefault();form.oninput=()=>{limite=25;filtrar()};
  form.querySelector('[data-limpar]').onclick=()=>{for(const k of Object.keys(filtros))form.elements.namedItem(k).value='';filtrar()};
  corpo.querySelector('[data-novo]').onclick=()=>tratar(()=>editor(null));
  corpo.querySelector('[data-atualizar]').onclick=()=>tratar(listar);
  filtrar();
 }
 function editor(r){
  const chave=db.chave();
  // Vínculos legíveis mesmo se o cadastro de origem mudar. Nunca buscar dados de outra obra.
  const op=valores=>[...new Set(valores.filter(Boolean))].map(v=>`<option value="${esc(String(v).slice(0,150))}"></option>`).join('');
  const materiais=op((window.appMateriais?.materiais||[]).map(m=>m.nome+' · #'+m.id));
  const saldos=window.appSaldoNF?.sessao===s?window.appSaldoNF.dados||{}:{};
  const nfs=Array.isArray(saldos.nfs)?saldos.nfs:[];
  const contratos=Array.isArray(saldos.contratos)?saldos.contratos:[];
  const notas=op(nfs.map(n=>[n.numero,n.fornecedor,n.id!=null?'#'+n.id:''].filter(Boolean).join(' · ')));
  const empresas=op(contratos.concat(nfs).map(n=>n.fornecedor));
  corpo.innerHTML=volta()+(r?titulo(r):'<h3>Novo registro</h3>')+`<form class="pp-d-form">
   ${r?'':`<label>Título<input required name="titulo" maxlength="140" minlength="3" placeholder="Ex. Divergência no recebimento"></label>
   <div class="pp-d-grid">${select('tipo','Tipo',db.tipos)}<label>Categoria<input required minlength="2" maxlength="60" name="categoria" list="pp-cats" placeholder="Selecione ou escreva"><datalist id="pp-cats">${opcoes(['Recebimento','Estoque','Documentação','Fornecimento','Segurança','Equipamentos','Outros'])}</datalist></label></div>`}
   <div class="pp-d-grid">${select('prioridade','Prioridade',db.prioridades,r?.prioridade)}${select('situacao','Situação',db.situacoes,r?.situacao)}</div>
   <label>${r?'Nova anotação':'Descrição'}<textarea rows="4" required name="texto" minlength="3" maxlength="4000" placeholder="Registre o que aconteceu e a providência tomada"></textarea></label>
   ${r?'':`<details><summary>Fornecedor, material, pedido e NF (opcional)</summary><div class="pp-d-grid">
   <label>Fornecedor<input name="fornecedor" list="pp-empresas" maxlength="150"><datalist id="pp-empresas">${empresas}</datalist></label><label>Material<input name="material" list="pp-mats" maxlength="150"><datalist id="pp-mats">${materiais}</datalist></label>
   <label>Referência do pedido<input name="pedido" maxlength="150"></label><label>Nota fiscal<input name="nf" list="pp-notas" maxlength="150"><datalist id="pp-notas">${notas}</datalist></label></div></details>`}
   <h3>Anexos opcionais</h3><div class="pp-d-grid"><label>Tirar foto<input type="file" accept="image/*" capture="environment" name="foto"></label>
   <label>Fotos, documentos ou e-mails<input type="file" multiple accept=".png,.jpg,.jpeg,.webp,.pdf,.xlsx,.docx,.txt,.msg,.eml" name="arquivos"></label></div>
   <small>Até 3 arquivos por anotação, com limite total de 3 MB. As fotos são otimizadas. As anotações ficam no histórico.</small>
   <div class="pp-acoes"><button class="btn btn-primary" type="submit">${r?'Acrescentar anotação':'Salvar registro'}</button></div></form>`;
  window.scrollTo(0,0);irLista();
  const f=corpo.querySelector('form');
  f.onsubmit=e=>{
   e.preventDefault();
   tratar(async()=>{
    if(navigator.onLine===false)throw {code:'kit/validation',message:'Conecte-se para salvar. Mantenha este formulário aberto.'};
    const fs=[...f.elements.foto.files,...f.elements.arquivos.files];
    if(fs.length>3)throw {code:'kit/validation',message:'Selecione no máximo três arquivos.'};
    const dados={};for(const k of ['titulo','tipo','categoria','texto','prioridade','situacao','material','fornecedor','pedido','nf'])dados[k]=f.elements.namedItem(k)?.value||'';
    const arquivos=[];msg.textContent='Preparando o registro…';
    for(const a of fs)arquivos.push(await fotoDiario(a));
    if(!ativo())return;
    await db.registrar(dados,r,chave,arquivos);
    if(!ativo())return;
    msg.textContent='Registro salvo. Protocolo '+(r?.protocolo||'DO-'+chave.toUpperCase());
    for(const k of Object.keys(filtros))filtros[k]='';
    await listar();
   });
  };
 }
 async function detalhes(r){
  const eventos=await db.ler(r.id);
  if(!ativo())return;
  if(eventos[eventos.length-1]?.versao!==r.versao){await listar();msg.textContent='O histórico mudou. Abra a versão atualizada.';return}
  const campos={fornecedor:'Fornecedor',material:'Material',pedido:'Pedido',nf:'Nota fiscal'};
  const links=Object.keys(campos).filter(k=>r.vinculos[k]).map(k=>esc(campos[k]+' · '+r.vinculos[k])).join('<br>');
  corpo.innerHTML=volta()+`<article class="pp-box">${titulo(r)}<small>${esc(r.autor)} · ${esc(hora(r.criado))}</small><p>${links}</p>
    <button class="btn btn-primary" type="button" data-anotar>+ Anotar ou atualizar</button></article><h3>Histórico da ocorrência</h3>`;
  window.scrollTo(0,0);irLista();
  corpo.querySelector('[data-anotar]').onclick=()=>tratar(()=>editor(r));
  for(const ev of eventos){
   const item=document.createElement('article');item.className='pp-box pp-d-nota';
   item.innerHTML=`<b>${esc(ev.autor)} · ${esc(hora(ev.quando))}</b>${situa(ev)}<p>${esc(ev.texto)}</p>`;
   for(const meta of ev.anexos){
    const b=document.createElement('button');b.className='pp-link';b.type='button';
    const imagem=['jpg','jpeg','webp','png'].includes(meta.ext);
    b.textContent=(imagem?'Ver foto · ':'Baixar · ')+meta.nome;
    b.onclick=()=>tratar(async()=>{
     const a=await db.anexo(r.id,ev.versao,meta);if(!ativo())return;
     if(imagem){
      const img=document.createElement('img');img.alt=meta.nome;
      const url=URL.createObjectURL(a.blob);img.onload=img.onerror=()=>URL.revokeObjectURL(url);img.src=url;
      b.replaceWith(img);return;
     }
     if(window.Capacitor?.isNativePlatform?.()){
      const plugin=window.Capacitor.Plugins?.RelatorioPDF||window.Capacitor.registerPlugin('RelatorioPDF');
      await plugin.anexo({nome:a.nome,base64:a.base64()});return;
     }
     const link=document.createElement('a');link.download=a.nome;link.href=URL.createObjectURL(a.blob);
     document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000);
    });item.append(b);
   }
   corpo.append(item);
  }
 }
 tratar(listar);
}


})();
