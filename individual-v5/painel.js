(()=>{
'use strict';
const esc=t=>String(t??'').replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const cargos={supervisor:'Supervisor',admin:'Administração',engenharia:'Engenharia',almoxarife:'Almoxarife',go:'GO · legado'};
const metricas=o=>[o.materiais,o.movimentos,o.equipamentos,o.entregas,o.romaneios].map(v=>Array.isArray(v)?v.length:0);
const ativo=p=>p.ativo&&!p.pendente;
const contaObra=(dados,o)=>dados.usuarios.filter(p=>!p.geral&&Object.hasOwn(p.obras||{},o.id));
const filtrar=(txt,q)=>txt.normalize('NFD').replace(/\p{Diacritic}/gu,'').toLowerCase().includes(q.normalize('NFD').replace(/\p{Diacritic}/gu,'').trim().toLowerCase());
const icones={
 lixeira:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7M14 10v7',
 pdf:'M12 3v12m-5-5 5 5 5-5M4 16v4h16v-4',
 contrato:'M5 3h10l4 4v14H5zM14 3v6h5M8 13h8M8 17h5',
 folha:'M5 2h14v20l-3-2-4 2-4-2-3 2zM8 7h8M8 11h8M8 15h4',
 pedidos:'M3 20v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M14 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M16 10l2 2 4-5',
 inicio:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 obras:'M3 21h18M5 21V4l10-2v19m0-14h5v14M9 7h2m-2 4h2m-2 4h2',
 pessoas:'M15 21v-2a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v2M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0M16 4a3.5 3.5 0 0 1 0 7m1 3q5 0 5 7',
 historico:'M3 11a9 9 0 1 1 2 7M3 4v7h6m3-4v6l4 2',
 sair:'M10 3H4v18h6M9 12h12m-5-5 5 5-5 5',prox:'M4 12h16m-6-6 6 6-6 6',
 caixa:'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10m-5-17 9 5',
 move:'M3 8h17l-5-5m6 13H4l5 5',plus:'M12 5v14M5 12h14',
 editar:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',
 busca:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0m-2 5 6 6',
 voltar:'M20 12H4l6-6m-6 6 6 6',atualizar:'M5 6a9 9 0 1 1-1 11M4 2v6h6',
 x:'M6 6l12 12M18 6 6 18',ok:'M4 12l5 5L20 6'};
const i=k=>`<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.85" aria-hidden="true"><path d="${icones[k]}"/></svg>`;
const eventos={'excluir-obra':'Excluiu a obra','restaurar-obra':'Restaurou a obra','excluir-usuario':'Excluiu o usuário','restaurar-usuario':'Restaurou o usuário','excluir-reserva':'Excluiu o pré-cadastro','restaurar-reserva':'Restaurou o pré-cadastro',supervisao:'Abriu a supervisão',aprovada:'Autorizou o acesso',recusada:'Recusou o acesso',entrada:'Entrou na obra',painel:'Abriu o painel',estorno:'Estornou uma baixa',pedido:'Solicitou estorno','novo-usuario':'Criou autorização','editar-usuario':'Alterou acesso','novo-obra':'Cadastrou obra','editar-obra':'Atualizou obra',estoque:'Registrou retirada',negado:'Acesso recusado'};
const abas={inicio:'Visão geral',obras:'Obras',pessoas:'Usuários',pedidos:'Solicitações',historico:'Auditoria'};
const bot=(acao,t,icone,id='',c='')=>`<button type="button" aria-label="${esc(t)}" data-a="${acao}" data-id="${esc(id)}" class="${c}">${icone?i(icone):''}${esc(t)}</button>`;
const vazio=t=>`<div class="vazio">${esc(t)}</div>`;
const fmt=n=>Number(n).toLocaleString('pt-BR');
const data=t=>new Date(t).toLocaleString('pt-BR',{day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit',timeZone:'America/Sao_Paulo'});
function abrir(api){
 const box=document.createElement('div');box.id='area-geral';document.body.append(box);
 const r=box.attachShadow({mode:'open'}),$=s=>r.querySelector(s),u=api.u;
 const estilo=window.estiloGeral?`<style>${window.estiloGeral}</style>`:'<link rel="stylesheet" href="./individual-v5/painel.css?v=43">';

 let escopo='destaques',de='',ate='',autor='',tamanho=100;
 const categoria=e=>['entrada','supervisao','painel'].includes(e.evento)?'acessos':['estoque','pedido','estorno'].includes(e.evento)?'operacao':'seguranca';
 const relevante=e=>categoria(e)!=='acessos';
 const diaAud=t=>new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit',year:'numeric'}).format(new Date(t));
 const opcoes=(op,valor)=>op.map(([k,v])=>`<option value="${esc(k)}" ${k===valor?'selected':''}>${esc(v)}</option>`).join('');
 const aud=()=>`<div class="pp-hist">
 <label>Exibir<select id="ppTipo">${opcoes([['destaques','Ações principais'],['operacao','Operação'],['seguranca','Segurança e gestão'],['acessos','Acessos'],['todos','Tudo']],escopo)}</select></label>
 <label>Usuário<select id="ppPessoa">${opcoes([['','Todos'],...Array.from(new Set(dados.eventos.map(e=>e.uid).filter(Boolean)),id=>[id,nome(id)])],autor)}</select></label>
 <label>De<input id="ppDe" type="date" value="${esc(de)}"></label><label>Até<input id="ppAte" type="date" value="${esc(ate)}"></label></div>
 <p>${dados.eventos.length} eventos carregados · horário de Brasília. Para ver entradas, selecione Acessos.</p>`;
 function destaque(v){
   const t=['Crítico','Crítica','Excedido','Esgotado','Vencido','Sem saldo','Abaixo do mínimo'].includes(v)?'risco':
    ['Atenção','Alerta','No mínimo','Cobertura curta','Conferir saldo','Parcial','Em aberto','Em Aberto'].includes(v)?'cuidado':
    ['Saldo OK','Regular','Concluído','Concluída','OK'].includes(v)?'ok':'neutro';
   return `<span class="pp-selo ${t}">${esc(v||'—')}</span>`
 }
 function validades(os){
   const lotes=os.flatMap(o=>(o.materiais||[]).flatMap(m=>(m.validade||[]).map(l=>({...l,obra:o.nome,nome:m.nome})))).sort((a,b)=>a.validade.localeCompare(b.validade));
   if(!lotes.length)return '';
   return `<details class="pp-val"><summary>Validade dos lotes · ${lotes.filter(l=>l.status!=='Regular').length} em alerta</summary>${lotes.map(l=>`<p>${destaque(l.status)} ${esc(l.obra)} · ${esc(l.nome)} · ${esc(l.codigo)} · ${esc(l.validade.split('-').reverse().join('/'))} · Saldo ${esc(l.saldo)}</p>`).join('')}</details>`
 }
 let dados={obras:[],usuarios:[],eventos:[]},aba='inicio',selecionada='',termo='',obraFiltro='',espera=false,geracao=0;
 const supervisao=u.role==='supervisor'&&!u.geral;
 const ehSupervisor=p=>Object.values(p?.obras||{}).includes('supervisor');
 const pegar=id=>dados.obras.find(o=>o.id===id);
 const rotuloObra=o=>esc(o.codigo?o.nome+' · '+o.codigo:o.nome);
 const usuario=id=>dados.usuarios.find(p=>p.id===id);
 const nome=id=>usuario(id)?.nome||(u.uid===id?u.nome:'Conta da equipe');
 const tituloObra=id=>pegar(id)?.nome||(dados.lixeira||[]).find(x=>x.tipo==='obra'&&x.id===id)?.nome||(id?'Obra indisponível':'Geral');
 const gerencia=()=>u.geral&&u.role==='geral'&&!!api.lixeira&&!api.demo&&!api.retrato;
 const removidos=()=>(dados.lixeira||[]).filter(p=>aba==='obras'?p.tipo==='obra':p.tipo!=='obra');
 const atalhos=()=>gerencia()&&['obras','pessoas'].includes(aba)?bot('lixeira','Lixeira ('+removidos().length+')','lixeira','','simples'):'';
 const chip=p=>`<span class="tag ${!p.ativo?'inativo':p.pendente?'pendente':''}">${!p.ativo?'Inativo':p.pendente?'Pendente':'Ativo'}</span>`;
 const iniciais=s=>esc(String(s).trim().split(/\s+/).slice(0,2).map(n=>n[0]).join('').toUpperCase());
 const grade=(cards)=>`<div class="kpis">${cards.map(([name,v,icon])=>`<article><span class="ico">${i(icon)}</span><div><small>${name}</small><strong>${fmt(v)}</strong></div></article>`).join('')}</div>`;
 const filtro=()=>`<div class="filtro"><label>${i('busca')}<input id="pesquisa" type="search" placeholder="Pesquisar" aria-label="Pesquisar" value="${esc(termo)}"></label>${aba==='obras'?'':`<select id="filtro" aria-label="Filtrar por obra"><option value="">Todas as obras</option>${dados.obras.map(o=>`<option value="${esc(o.id)}" ${o.id===obraFiltro?'selected':''}>${rotuloObra(o)}</option>`).join('')}</select>`}</div>`;
 function cards(obras){
   return obras.length?`<div class="obras">${obras.map(o=>{
     const [m,v,e,d]=metricas(o);
     const c=contaObra(dados,o).filter(ativo).length;
     return `<article class="obra"><button class="cartao" data-a="${u.geral||supervisao?'abrir':'entrar'}" data-id="${esc(o.id)}">
      <div class="arte"><span class="codigo">${esc(o.codigo)}</span><span class="tag ${o.ativo?'':'inativo'}">${o.ativo?'Ativa':'Pausada'}</span>
      <svg viewBox="0 0 225 115" class="predios" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M2 111h220m-204 0V74l39-10v47m-22-2V81m12-2v31M56 81l26-5v35m-7-34V28l53-16v99m-44 0V35l36-11v87m-28-3V35m10 73V31m9 77V29m17-17 33 18v78m-27-1V30l21 11v70m-24-70 27 13m-27 4 27 12m-27 7 27 10m-27 8 27 8m3 3V61l30-10v60m-25-3V66l20-6v47m5-56 19 10v50M11 33h63M19 33l11-12h13l24 12M30 21V8l12 13M30 33v38M39 33v35m-9-35 9 13-9 11 9 11M66 34v14q5 5 0 7"/></svg></div>
      <div class="miolo"><h3>${esc(o.nome)}</h3><small>${api.operacaoSupervisor?'Administração da obra':supervisao?'Somente consulta':esc(o.endereco||'Endereço não informado')}</small>
      ${o.pendenteResumo?'<p>Resumo pendente</p>':supervisao?`<div class="numeros"><span><b>${m}</b>Materiais</span><span><b>${v}</b>Movimentações</span></div>`:u.geral&&o.ativo?`<div class="numeros"><span><b>${m}</b>Materiais</span><span><b>${d}</b>Entregas</span><span><b>${c}</b>Usuários</span></div>`:''}
      <div class="abrir">${u.geral||supervisao?'Ver obra':'Entrar na obra'} ${i('prox')}</div></div></button></article>`;
   }).join('')}</div>`:vazio('Nenhuma obra encontrada.');
 }
 function listaPessoas(ps){
  return ps.length?ps.map(p=>{
    const locais=p.geral?'Todas as obras · Administrador Geral':Object.entries(p.obras||{}).map(([k,c])=>`${esc(tituloObra(k))} · ${esc(cargos[c])}`).join('<br>');
    return `<div class="linha pessoa"><span class="avatar">${iniciais(p.nome)}</span><div class="pessoa-id"><b>${esc(p.nome)}</b><small>${esc(p.email||'Titular')}</small></div><div class="perfis">${locais}</div>${chip(p)}<div class="acoes">${api.demo&&p.ativo&&ehSupervisor(p)?p.pendente?bot('simularSupervisor','Simular pedido','pedidos',p.id):bot('verSupervisor','Ver painel','inicio',p.id):''}${p.geral?'<small>Protegido</small>':bot('editarPessoa','Editar','editar',p.id)}${gerencia()&&!p.geral&&p.id!==u.uid?bot('excluirPessoa','Excluir','lixeira',p.id,'perigo'):''}</div></div>`;
  }).join(''):vazio('Nenhum usuário para exibir.');
 }
 function log(es){
  return es.length?es.map(e=>`<div class="linha"><span class="ico">${i(e.evento==='entrada'?'pessoas':e.evento==='estoque'?'caixa':'historico')}</span><div class="flex"><b>${esc(eventos[e.evento]||'Evento registrado')}${e.evento?.endsWith('-usuario')&&e.alvo?' · '+esc(usuario(e.alvo)?.nome||(dados.lixeira||[]).find(x=>x.id===e.alvo)?.nome||'Conta da equipe'):''}</b><small>${esc(nome(e.uid))} · ${esc(tituloObra(e.obra))} · ${esc(e.origem)}</small></div><small>${esc(data(e.quando))}</small></div>`).join(''):vazio('Nenhum evento neste recorte.');
 }
 function resultados(){
  if(aba==='obras')return cards(dados.obras.filter(o=>filtrar([o.nome,o.codigo,o.endereco,o.responsavel].join(' '),termo)));
  if(aba==='pessoas')return listaPessoas(dados.usuarios.filter(p=>(!obraFiltro||p.geral||Object.hasOwn(p.obras||{},obraFiltro))&&filtrar([p.nome,p.email,...Object.values(p.obras||{}).map(x=>cargos[x])].join(' '),termo)));
  const mostrar=dados.eventos.filter(e=>(escopo==='todos'||(escopo==='destaques'?relevante(e):escopo===categoria(e)))&&
   (!autor||autor===e.uid)&&(!de||diaAud(e.quando)>=de)&&(!ate||diaAud(e.quando)<=ate)&&
   (!obraFiltro||e.obra===obraFiltro)&&filtrar([eventos[e.evento],nome(e.uid),e.origem,tituloObra(e.obra)].join(' '),termo));
  return log(mostrar)+(dados.eventos.length>=tamanho&&api.maisEventos?bot('maisEventos','Carregar mais 100 eventos','plus','','link'):'');
 }
 function relatorio(o){
   if(!o?.ativo||!(u.geral||supervisao)||api.demo||api.retrato)return '';
   if(o.pendenteResumo&&u.geral)return '<div class="nota">Dados operacionais indisponíveis. Atualize para tentar novamente.</div>';
   if(o.pendenteResumo)return '<div class="nota">O relatório ficará disponível após a primeira atualização da gerência.</div>';
   return `<div class="tit relatorio"><div><h2>Relatório da obra</h2><small>Pesquise por área ou baixe a planilha · ${o.horaResumo?'Resumo de '+dia(o.horaResumo):'Dados do painel'}</small></div><div class="acoes">${bot('consulta','Consultar relatório','busca',o.id,'forte')}${bot('excel','Baixar Excel','folha',o.id)}</div></div>${o.syncFalhou?'<div class="nota">Não foi possível atualizar a supervisão. Tente atualizar o painel.</div>':''}`;
 }
 function detalhe(o){
    const [m,v,eq,en,rom]=metricas(o);
    const ps=contaObra(dados,o);
    const abasDados=[['Materiais',m],['Movimentações',v],['Entregas',en],['Equipamentos',eq],['Romaneios',rom]];
    return `${bot('obras','Todas as obras','voltar','','link')}<div class="cab"><div><small>${esc(o.codigo)} · ${o.ativo?'Ativa':'Pausada'}</small><h1>${esc(o.nome)}</h1><p>${esc(o.endereco||'Sem endereço')} · ${esc(o.responsavel||'Sem responsável')}</p></div><div class="acoes">${bot('editarObra','Editar','editar',o.id)}${gerencia()?bot('excluirObra','Excluir obra','lixeira',o.id,'perigo'):''}${o.ativo?bot('entrar',api.demo?'Simular app':'Abrir controles','prox',o.id,'forte'):''}</div></div>
    ${relatorio(o)}${o.ativo?resumoModulos()+grade(abasDados.slice(0,4).map(([n,k],j)=>[n,k,['caixa','move','historico','obras'][j]])):vazio('Acesso pausado. Edite a obra para reativá-la.')}
    <div class="dividir"><div class="bloco"><div class="tit"><h2>Equipe da obra</h2>${bot('novaPessoa','Vincular','plus',o.id,'link')}</div>${listaPessoas(ps)}</div>
    <div class="bloco"><h2>Atividade da obra</h2>${log(dados.eventos.filter(e=>relevante(e)&&e.obra===o.id).slice(0,5))}</div></div>
    ${o.ativo?`<div class="bloco"><div class="tit"><h2>Estoque</h2><small>${rom} romaneios</small></div>${(o.materiais||[]).slice(0,12).map(m=>`<div class="linha"><span class="flex">${esc(m.nome||m.material||'Item cadastrado')}</span><b>${esc(m.quantidade)} ${esc(m.unidade||'')}</b></div>`).join('')||vazio('Obra sem materiais cadastrados.')}</div>`:''}`;
 }
 const pendentes=()=> (dados.solicitacoes||[]).filter(s=>s.status==='pendente');
 function avisoPendentes(){
  const n=pendentes().length;
  return n?`<div class="aviso"><div><b>${n===1?'1 solicitação de acesso':n+' solicitações de acesso'}</b><small>${esc(pendentes()[0].nome)} solicitou acesso à obra ${esc(pegar(pendentes()[0].obra)?.nome||pendentes()[0].obra)}.</small></div>${bot('pedidos','Analisar pedido','prox','','forte')}</div>`:'';
 }
 function solicitacoes(){
  const lista=dados.solicitacoes||[];
  const linha=s=>{
    const o=pegar(s.obra),pendente=s.status==='pendente',liberada=s.status==='aprovada';
    return `<article class="linha solicitacao"><span class="avatar">${iniciais(s.nome)}</span><div class="flex"><b>${esc(s.nome)}</b><small>${esc(s.email)}</small><small>${esc(o?.nome||'Código não identificado')} · ${esc(o?.codigo||s.obra.toUpperCase())} · ${esc(data(s.quando))}</small></div>${pendente?`<div class="acoes">${bot('negar','Recusar','x',s.id,'recusar')}${bot('aceitar','Permitir entrada','ok',s.id,'forte')}</div>`:`<span class="tag ${liberada?'':'inativo'}">${liberada?'Aprovada · '+esc(cargos[s.cargo]):'Recusada'}</span>`}</article>`;
  };
  return `<div class="cab"><div><h1>Solicitações</h1><p>Confira a identidade, a obra e o cargo antes de aprovar. O cadastro envia o pedido antes da confirmação do e-mail. A entrada exige e-mail confirmado.</p></div>${api.demo?bot('simularCadastro','Simular cadastro','plus','','forte'):''}</div>
  <div class="bloco"><h2>Aguardando sua decisão (${pendentes().length})</h2>${pendentes().map(linha).join('')||vazio('Nenhuma solicitação pendente.')}</div>
  <div class="bloco anteriores"><h2>Decisões anteriores</h2>${lista.filter(s=>s.status!=='pendente').sort((a,b)=>b.decididoEm-a.decididoEm).map(linha).join('')||vazio('Nenhuma decisão registrada.')}</div>`;
 }
 function decidir(s,aprovar,simular=false){
   const dialog=$('dialog'),obra=s&&pegar(s.obra);
   const convite=!simular&&aprovar&&dados.usuarios.find(p=>p.pendente&&ehSupervisor(p)&&p.email.toLowerCase()===s.email.toLowerCase());
   const ids=convite?Object.keys(convite.obras):[];
   const titulo=simular?'Simular um pedido':aprovar?'Permitir entrada?':'Recusar entrada?';
   const campos=simular?`<label>Nome fictício<input name="nome" maxlength="80" required value="João de Souza"></label><label>E-mail de exemplo<input name="email" type="email" required value="joao${(dados.solicitacoes||[]).length+1}@exemplo.invalid"></label><label>Obra<select name="obra" required>${dados.obras.filter(o=>o.ativo).map(o=>`<option value="${esc(o.id)}">${rotuloObra(o)}</option>`).join('')}</select></label>`:
   `<div><b>${esc(s.nome)}</b><small>${esc(s.email)}</small><p>Pedido para ${obra?rotuloObra(obra):esc(s.obra)}.</p></div>
   ${convite?`<div class="vinculos"><b>Supervisor · administração das obras vinculadas</b>${ids.map(id=>`<div>${pegar(id)?rotuloObra(pegar(id)):esc(id)}${pegar(id)?.ativo?'':' · pausada'}</div>`).join('')}<p>Pode operar o Controle de Materiais nas obras selecionadas. Romaneios apenas para consulta com fotos. A gestão de usuários e a auditoria permanecem restritas à gerência geral.</p></div>`:aprovar?`<label>Obra autorizada<select name="obra" required><option value="">Selecione</option>${dados.obras.filter(o=>o.ativo).map(o=>`<option ${s.obra===o.id?'selected':''} value="${esc(o.id)}">${rotuloObra(o)}</option>`).join('')}</select></label>
   <label>Cargo<select name="cargo" required><option value="">Escolha o cargo</option><option value="admin">Administração</option><option value="engenharia">Engenharia</option><option value="almoxarife">Almoxarife</option></select></label><p>A conta só terá acesso à obra que você selecionar.</p>`:'<p>A conta continuará sem acesso. A recusa ficará no histórico.</p>'}`;
   dialog.innerHTML=`<form><div class="tit"><h2>${titulo}</h2>${bot('cancelar','Fechar','x','','simples')}</div>${campos}${api.demo?'<small>Simulação com dados fictícios</small>':'<label>Confirme sua senha de administrador<input type="password" name="senha" required autocomplete="current-password"></label>'}<output role="alert"></output><div class="acoes">${bot('cancelar','Cancelar')}<button class="${simular||aprovar?'forte':'recusar'}" type="submit">${simular?'Enviar pedido':aprovar?'Confirmar acesso':'Confirmar recusa'}</button></div></form>`;
   dialog.showModal();const form=$('form');
   form.onsubmit=async ev=>{
    ev.preventDefault();if(espera)return;
    const valor=k=>form.elements.namedItem(k)?.value.trim()||'';
    const item=simular?{nome:valor('nome'),email:valor('email').toLowerCase(),obra:valor('obra')}:{id:s.id,aprovar,cargo:valor('cargo'),obra:valor('obra')};
    if(convite)Object.assign(item,{cargo:'supervisor',obra:ids[0],revisao:convite.rev});
    const senha=form.elements.senha?.value;if(form.elements.senha)form.elements.senha.value='';
    espera=true;const submit=form.querySelector('button[type=submit]');submit.disabled=true;
    try{
      await api.salvar(simular?'simular':'decisao',item,senha);
      dialog.close();await carregar();mensagem(simular?'Pedido enviado para análise.':convite?'Supervisão liberada nas obras selecionadas.':aprovar?'Acesso aprovado para a obra escolhida.':'Acesso recusado.');
    }catch{const a=$('output');if(a)a.textContent='Não foi possível concluir. Confira os dados e atualize a lista.'}
    finally{espera=false;submit.disabled=false}
   };
 }

 let modulo='',recorte='',busca='',estadoFiltro='',limite=20;
 const qtd=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:3}):'—';
 const dinheiro=n=>Number.isFinite(n)?n.toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'—';
 function dia(x){
   if(!x)return 'Sem data';
   if(/^\d{4}-\d\d-\d\d$/.test(x))return x.split('-').reverse().join('/');
   const d=new Date(x);return Number.isNaN(+d)?'Sem data':d.toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
 }
 const modulos={
   equipamentos:['Equipamentos alocados','obras','Cadastro de locação'],
   emprestados:['Equipamentos emprestados','move','Entregas em uso'],
   contratos:['Contratos','contrato','Controle de contratos'],
   romaneios:['Romaneios','folha','Controle de romaneios'],
   materiais:['Estoque de materiais','caixa','Materiais cadastrados'],
   movimentos:['Movimentações','historico','Histórico da obra'],
   saldos:['Saldo por NF','folha','Saldos por contrato']
 };
 const listaAtiva=()=>dados.obras.filter(o=>o.ativo&&(!selecionada||o.id===selecionada)&&(!recorte||selecionada||recorte===o.id));
 function linhas(os,tipo){
   return os.filter(o=>!o.pendenteResumo).flatMap(o=>(o[tipo]||[]).map(item=>({obra:o.nome,item})));
 }
 function resumoModulos(){
   const os=listaAtiva(),prontas=os.filter(o=>!o.pendenteResumo);
   const obras=dados.obras.filter(o=>o.ativo);
   const estoque=linhas(os,'materiais'),roms=linhas(os,'romaneios');
   const alertas=linhas(os,'saldos').filter(({item})=>['Crítico','Esgotado','Excedido'].includes(item.status)).length;
   const notas={
     equipamentos:'Cadastros de locação',emprestados:'Itens marcados em uso',
     contratos:linhas(os,'saldos').length+' saldos por NF · '+alertas+' críticos',
     romaneios:roms.filter(({item:r})=>['Em Aberto','Parcial'].includes(r.status)).length+' em aberto ou parciais',
     materiais:estoque.filter(({item:m})=>m.quantidade===0).length+' sem saldo',
     movimentos:'Registros de materiais'
   };
   const cartoes=Object.entries(modulos).filter(([k])=>k!=='saldos').map(([k,[titulo,icone]])=>{
     const total=prontas.length||!os.length?fmt(linhas(os,k).length):'—';
     return `<button class="consulta ${modulo===k||k==='contratos'&&modulo==='saldos'?'ativa':''}" data-a="consultar" data-id="${k}" aria-label="${titulo}" aria-expanded="${modulo===k||k==='contratos'&&modulo==='saldos'}">
       <span class="ico">${i(icone)}</span><span class="nomeMod">${titulo}</span>${i('prox')}<strong>${total}</strong><small>${prontas.length||!os.length?esc(notas[k]):'Aguardando resumo'}</small></button>`;
   }).join('');
   const avisos=[];
   if(os.length!==prontas.length)avisos.push('Resumo indisponível para '+os.filter(o=>o.pendenteResumo).map(o=>o.nome).join(', ')+'. Os totais incluem apenas as demais obras.');
   const datas=prontas.map(o=>o.horaResumo).filter(Boolean);
   if(datas.length)avisos.push('Resumo mais antigo do recorte em '+dia(Math.min(...datas))+'. Atualize para conferir alterações.');
   return `<div class="cab recorte"><h2>Operação ${selecionada?'da obra':'por obra'}</h2>${selecionada?'':`<select id="recorteObras" aria-label="Selecionar obra do painel"><option value="">Todas as obras ativas (${obras.length})</option>${obras.map(o=>`<option value="${esc(o.id)}" ${recorte===o.id?'selected':''}>${rotuloObra(o)}</option>`).join('')}</select>`}</div>
     ${avisos.map(a=>`<div class="nota">${esc(a)}</div>`).join('')}${validades(os)}<div class="consultas">${cartoes}</div>${modulo?detalharModulo(os):''}`;
 }
 function colunas(k,v){
   const quando=dia(v.data)+(v.horario?' · '+v.horario:'');
   switch(k){
    case 'equipamentos':return [v.nome,v.locadora,quando,v.situacao];
    case 'emprestados':return [v.nome,quando,'Em uso'];
    case 'contratos':return [v.nome,v.fornecedor,quando,...(supervisao&&!api.retrato?[]:[dinheiro(v.valorInicial),v.alerta==null?'—':qtd(v.alerta)+'%'])];
    case 'saldos':return [v.nome,v.unidade,...[v.contrato,v.usado,v.saldo].map(n=>n==null?'—':v.unidade==='R$'?dinheiro(n):qtd(n)),v.status];
    case 'romaneios':return [v.material,v.empresa,quando,qtd(v.quantidade),v.status];
    case 'materiais':return [v.nome,v.unidade||'—',qtd(v.quantidade),v.quantidade===0?'Sem saldo':v.quantidade>0?'Com saldo':'Conferir'];
    case 'movimentos':return [v.materialNome,dia(v.dataHora),qtd(v.quantidade),v.tipo==='saida'?'Saída':v.tipo==='entrada'?'Entrada':'Sem classificação'];
   }
 }
 const rotulos=()=>({
   equipamentos:['Equipamento','Locadora','Data de locação','Situação'],
   emprestados:['Equipamento','Entrega','Situação'],
   contratos:['Contrato','Fornecedor','Início',...(supervisao&&!api.retrato?[]:['Valor inicial','Alerta'])],
   saldos:['Contrato','Unidade','Vigente','Lançado','Saldo','Situação'],
   romaneios:['Material','Empresa','Data','Qtd.','Situação'],
   materiais:['Material','Unidade','Qtd.','Situação'],
   movimentos:['Material','Data','Qtd.','Tipo']
 });
 function prepararLinhas(os){
   const ds=linhas(os,modulo);
   if(!['materiais','saldos'].includes(modulo)){
     const tempo=x=>Date.parse(x.dataHora||((x.data||'')+(x.horario?'T'+x.horario:'')))||0;
     ds.sort((a,b)=>tempo(b.item)-tempo(a.item));
   }
   return ds.map(({obra,item})=>[obra,...colunas(modulo,item)]);
 }
 function tabela(ds){
   const labels=['Obra',...rotulos()[modulo]];
   const lista=ds.filter(l=>(!estadoFiltro||estadoFiltro===l.at(-1))&&filtrar(l.join(' '),busca));
   const total=lista.length;
   if(!total)return vazio(ds.length?'Nenhum resultado para os filtros.':'Sem registros para este recorte.');
   const tr=lista.slice(0,limite).map(l=>`<tr>${l.map((v,j)=>`<td data-campo="${labels[j]}">${labels[j]==='Situação'?destaque(v):esc(v||'—')}</td>`).join('')}</tr>`).join('');
   return `<div class="tabelaOps"><table><thead><tr>${labels.map(t=>`<th scope="col">${t}</th>`).join('')}</tr></thead><tbody>${tr}</tbody></table></div>
      <div class="tit fimOps"><small role="status">${Math.min(total,limite)} de ${total} registros</small>${total>limite?bot('maisLinhas','Mostrar mais','plus','','link'):''}</div>`;
 }
 function detalharModulo(os){
   const linhasVisiveis=prepararLinhas(os),opcoes=modulo==='contratos'?[]:[...new Set(linhasVisiveis.map(l=>l.at(-1)))].filter(Boolean);
   if(!opcoes.includes(estadoFiltro))estadoFiltro='';
   const n=k=>os.reduce((a,o)=>a+(o[k]||0),0);
   const subtitulo={
    equipamentos:'O cadastro indica vínculo com a locadora. O sistema original não registra a data de encerramento da locação.',
    emprestados:`Somente itens em uso. Itens sem situação definida ficam de fora (${n('semEstado')}).${n('conflitos')?' Há empréstimos repetidos para o mesmo equipamento. Confira as entregas.':''}`,
    contratos:`Contratos cadastrados · ${n('aditivos')} aditivos registrados. Consulte o saldo vigente na aba Saldo por NF.`,
    saldos:'Valor inicial mais aditivos, descontadas as notas. Registros ainda sem confirmação mantêm a unidade anterior.',
    movimentos:'Registros antigos sem tipo permanecem sem classificação.',
    romaneios:'Cada linha representa um registro do controle de romaneios.',
    materiais:'Saldo por material. Quantidades de unidades diferentes não são somadas.'
   };
   return `<section class="bloco operacoes" tabindex="-1" aria-label="Detalhes de ${modulos[modulo][0]}"><div class="tit"><h2>${modulos[modulo][0]}</h2>${bot('fecharConsulta','Fechar','x','','simples')}</div>
       <p>${esc(subtitulo[modulo])}</p>
       ${['contratos','saldos'].includes(modulo)?`<div class="acoes subaba">${bot('consultar','Contratos cadastrados','contrato','contratos',modulo==='contratos'?'forte':'')}${bot('consultar','Saldo por NF','folha','saldos',modulo==='saldos'?'forte':'')}</div>`:''}
       <div class="filtro"><label>${i('busca')}<input type="search" placeholder="Pesquisar nos registros" aria-label="Pesquisar nos registros" id="buscarModulo" value="${esc(busca)}"></label>
       ${opcoes.length>1?`<select id="statusModulo" aria-label="Filtrar situação"><option value="">Todas as situações</option>${opcoes.map(v=>`<option ${estadoFiltro===v?'selected':''} value="${esc(v)}">${esc(v)}</option>`).join('')}</select>`:''}</div>
       <div id="linhasModulo">${tabela(linhasVisiveis)}</div></section>`;
 }
 function ativarConsultas(){
   $('#recorteObras')?.addEventListener('change',e=>{recorte=e.target.value;limparFiltro();desenhar()});
   const preencher=()=>{limite=20;$('#linhasModulo').innerHTML=tabela(prepararLinhas(listaAtiva()))};
   $('#buscarModulo')?.addEventListener('input',e=>{busca=e.target.value;preencher()});
   $('#statusModulo')?.addEventListener('change',e=>{estadoFiltro=e.target.value;preencher()});
 }
 function limparFiltro(){busca='';estadoFiltro='';limite=20}
 function indicadoresDiario(){
   if(api.produto||api.retrato||api.demo)return '';
   const obras=listaAtiva();
   if(!obras.length)return '';
   return '<section class="bloco pp-d-painel"><h2>Diário de Ocorrências</h2>'+obras.map(o=>{
     const d=o.diario;
     return '<article><b>'+esc(o.nome)+'</b>'+(d?
      '<div><span>Em aberto <b>'+esc(d.abertos)+'</b></span><span>Pendências abertas <b>'+esc(d.pendencias)+'</b></span><span class="'+(d.urgentes?'pp-d-vermelho':'')+'">Urgentes em aberto <b>'+esc(d.urgentes)+'</b></span><span>Resolvidos <b>'+esc(d.concluidos)+'</b></span></div>':
      '<small>Indicadores indisponíveis. Atualize o painel.</small>')+'</article>';
   }).join('')+'</section>';
 }
 function resumoSupervisor(){
   const os=dados.obras.filter(o=>o.ativo),o=os.find(x=>x.id===selecionada);
   const voltar=api.demo?bot('voltarGeral','Voltar à administração','voltar','','link'):'';
   if(api.produto&&!o)return `<div class="cab"><div><h1>Escolha uma obra</h1><p>Controle de Materiais · Somente consulta</p></div></div>${cards(os)}`;
   const titulo=api.retrato?'Consulta do backup':o?o.nome:'Minhas obras';
   return `${o?bot('obras',api.produto?'Trocar obra':'Minhas obras','voltar','','link'):''}${voltar}<div class="cab"><div><h1>${esc(titulo)}</h1><p>${esc(api.retrato||u.nome+' · Somente consulta das obras autorizadas')}</p></div><span class="tag">${api.retrato?'Arquivo local':'Supervisor'}</span></div>
    ${relatorio(o)}${resumoModulos()}${indicadoresDiario()}${o?'':`<div class="tit"><h2>Obras sob sua supervisão</h2></div>${cards(os.filter(x=>!recorte||x.id===recorte))}`}`;
 }

 function tela(){
  if(supervisao)return resumoSupervisor();
  if(!u.geral)return `<div class="cab"><div><h1>Escolha uma obra</h1><p>${api.operacaoSupervisor?'Supervisor · Administração nas obras vinculadas':'Você só verá as obras liberadas para sua conta.'}</p></div></div>${cards(dados.obras.filter(o=>o.ativo))}`;
  if(selecionada&&pegar(selecionada))return detalhe(pegar(selecionada));
  if(aba==='pedidos')return solicitacoes();
  if(aba!=='inicio')return `<div class="cab"><h1>${abas[aba]}</h1>${atalhos()}${aba==='historico'?'':aba==='obras'?bot('novaObra','Nova obra','plus','','forte'):`<div class="acoes">${bot('novoSupervisor','Novo supervisor','obras')}${bot('novaPessoa','Novo usuário','plus','','forte')}</div>`}</div>${aba==='historico'?aud():''}${filtro()}<div id="resultados" class="${aba==='obras'?'':'bloco'}">${resultados()}</div>`;
  const os=listaAtiva(),max=Math.max(1,...os.map(o=>metricas(o)[1]));
  return `<div class="cab"><div><h1>Visão geral</h1><p>${api.demo?'Selecione uma obra para simular o app. Os dados voltam ao início ao recarregar.':'Operação consolidada das obras ativas'}</p></div><div class="acoes">${api.demo?bot('verSupervisor','Visão do supervisor','obras'):''}${bot('novaObra','Nova obra','plus','','forte')}</div></div>
  <div id="pendentes">${avisoPendentes()}</div>
  ${resumoModulos()}<div class="faixaEquipe"><b>${dados.obras.filter(o=>o.ativo).length} obras ativas</b><span>${dados.usuarios.filter(ativo).length} contas ativas</span>${bot('pessoas','Gerenciar usuários','pessoas','','link')}</div>
  <div class="tit"><h2>Minhas obras</h2>${bot('obras','Ver todas','prox','','link')}</div>${cards(os.slice(0,3))}
  <div class="dividir"><div class="bloco"><h2>Movimentações por obra</h2><p>Registros acumulados</p>${os.map(o=>`<div class="barra"><div class="tit"><b>${esc(o.nome)}</b><span>${metricas(o)[1]}</span></div><div class="trilho"><div style="width:${metricas(o)[1]/max*100}%"></div></div></div>`).join('')||vazio('Cadastre uma obra para começar.')}</div><div class="bloco"><div class="tit"><h2>Atividade recente</h2>${bot('historico','Ver tudo',null,'','link')}</div>${log(dados.eventos.filter(relevante).slice(0,4))}</div></div>`;
 }
 function desenhar(){
  r.innerHTML=estilo+`<div class="shell"><aside><div class="marca"><img src="${esc(api.logo||'./logo.png')}" alt="Plano &amp; Plano"><div>Controle de<br>Materiais</div></div><div class="links">${Object.entries(abas).filter(([id])=>u.geral||id==='obras').map(([id,n])=>bot(id,n,id,'',((selecionada?'obras':aba)===id?'ligado':''))).join('')}</div>
  <div class="assinatura">Criação e desenvolvimento<br><b>Gustavo Mingas</b></div></aside>
  <div class="corpo"><div class="topo"><div class="pessoa-id"><b>${u.geral?'Administração geral':api.produto?'Controle de Materiais':api.retrato?'Arquivo de consulta':supervisao?'Painel de supervisão':'Minhas obras'}</b>${api.demo?'<small class="local">Demonstração · dados fictícios</small>':''}</div><div class="flex"></div>${api.retrato?'':bot('atualizar','Atualizar','atualizar','','simples')}<span class="avatar">${iniciais(u.nome)}</span><div class="conta"><b>${esc(u.nome)}</b><small>${u.geral?'Administrador Geral':api.retrato?'Somente leitura':supervisao?'Supervisor':'Equipe'}</small></div>${api.demo?'':bot('sair','Sair','sair','','simples')}</div>
  <div class="pagina">${tela()}</div></div></div><dialog></dialog><div id="notice" role="status"></div>`;
  contador();
  ativarConsultas();
  for(const [k,fn] of [['ppTipo',v=>escopo=v],['ppPessoa',v=>autor=v],['ppDe',v=>de=v],['ppAte',v=>ate=v]])
   $('#'+k)?.addEventListener('change',e=>{fn(e.target.value);$('#resultados').innerHTML=resultados()});
  $('#pesquisa')?.addEventListener('input',e=>{termo=e.target.value;$('#resultados').innerHTML=resultados()});
  $('#filtro')?.addEventListener('change',e=>{obraFiltro=e.target.value;$('#resultados').innerHTML=resultados()});
 }
 function contador(){
   if(!u.geral)return;
   const b=$('.links button[data-a=pedidos]');if(!b)return;
   const n=pendentes().length;
   b.querySelector('.contador')?.remove();
   b.setAttribute('aria-label','Solicitações'+(n?' · '+n+(n===1?' pendente':' pendentes'):''));
   if(n)b.insertAdjacentHTML('beforeend','<span class="contador">'+n+'</span>');
 }
 let timer;
 function mensagem(t){clearTimeout(timer);const n=$('#notice');n.textContent=t;timer=setTimeout(()=>n.textContent='',4700)}
 async function carregar(){
   const v=++geracao;
   try{const novo=await api.carregar();if(v!==geracao)return;dados=novo;tamanho=100;
    if(recorte&&!pegar(recorte)?.ativo)recorte='';
    if(selecionada&&!pegar(selecionada))selecionada='';
    desenhar()}
   catch{dados={obras:[],usuarios:[],eventos:[]};selecionada='';recorte='';modulo='';
     r.innerHTML=estilo+`<div class="pagina"><div class="bloco"><h2>Consulta indisponível</h2><p>Confira a conexão e tente novamente. Nenhum total foi calculado.</p><div class="acoes">${bot('atualizar','Tentar de novo','atualizar')}${api.demo||api.retrato?'':bot('sair','Sair','sair')}</div></div></div>`}
 }
 function verLixeira(){
   if(!gerencia())return;
   const d=$('dialog'),itens=removidos();
   d.innerHTML=`<form method="dialog"><div class="tit"><h2>Lixeira de ${aba==='obras'?'obras':'usuários'}</h2>${bot('cancelar','Fechar','x')}</div>
   <p>Ao restaurar, o cadastro volta inativo. Use Editar para revisar e liberar o acesso.</p>
   ${itens.map((p,j)=>`<div class="linha"><div class="flex"><b>${esc(p.nome)}</b><small>${esc(p.codigo||p.email)}${p.tipo==='reserva'?' · Pré-cadastro':''}</small><small>${p.quando?dia(p.quando):''}</small></div>${bot('restaurar','Restaurar','voltar',String(j))}</div>`).join('')||vazio('A lixeira está vazia.')}</form>`;
   d.showModal();
 }
 function confirmarMovimento(tipo,item,volta=false){
   if(!gerencia()||!item||item.geral||item.id===u.uid)return;
   const d=$('dialog'),obj=tipo==='obra'?'obra':tipo==='reserva'?'pré-cadastro':'usuário';
   const acao=(volta?'Restaurar ':'Excluir ')+obj;
   const efeito=volta?'O cadastro voltará inativo. Use Editar para reativá-lo depois da revisão.':
     tipo==='obra'?'Todos perderão o acesso a esta obra. Os dados e vínculos ficarão preservados na lixeira.':
     tipo==='reserva'?'O pré-cadastro deixará de liberar a aprovação. Você poderá restaurá-lo na lixeira.':
     'Esta pessoa perderá o acesso a todas as obras. A conta de autenticação e o histórico serão preservados.';
   // Ao restaurar, mantenha o mesmo diálogo aberto para evitar um evento de fechamento tardio.
   d.innerHTML=`<form><h2>${acao}?</h2><strong>${esc(item.nome)}</strong><small>${esc(item.codigo||item.email)}</small>
   <p>${efeito}</p><label>Sua senha de Administrador Geral<input name="senha" type="password" required autocomplete="current-password"></label>
   <output role="alert"></output><div class="acoes">${bot('cancelar','Cancelar')}<button type="submit" class="${volta?'forte':'confirmar-perigo'}">${acao}</button></div></form>`;
   const form=d.querySelector('form'),campo=form.elements.senha;
   d.oncancel=e=>{if(espera)e.preventDefault()};
   d.onclose=()=>{if(!d.open){campo.value='';d.oncancel=null;d.onclose=null}};
   form.onsubmit=async e=>{
     e.preventDefault();if(espera||!d.open||!gerencia()||!campo.value)return;
     espera=true;
     const senha=campo.value;campo.value='';
     const enviar=form.querySelector('button[type=submit]');enviar.disabled=true;
     try{
       await api.lixeira(tipo,{id:item.id,rev:item.rev||0},volta,senha);
       d.close();selecionada='';termo='';modulo='';obraFiltro='';recorte='';aba=tipo==='obra'?'obras':'pessoas';
       await carregar();
       if($('#notice'))mensagem(volta?'Cadastro restaurado como inativo.':'Cadastro movido para a lixeira.');
     }catch{form.querySelector('output').textContent='Não foi possível confirmar. Confira a senha ou atualize o painel.';campo.focus()}
     finally{espera=false;enviar.disabled=false}
   };
   if(!d.open)d.showModal();
   d.scrollTop=0;campo.focus();
 }
 function editar(tipo,item={},pre=''){
  const o=tipo==='obra',criar=!item.id,d=$('dialog');
  const campo=(k,n,max=80,req=true,tipo='text',resto='')=>`<label>${n}<input name="${k}" type="${tipo}" maxlength="${max}" value="${esc(item[k])}" ${req?'required':''} ${resto}></label>`;
  const map=item.obras||{},sup=tipo==='supervisor'||ehSupervisor(item);
  const pessoa=sup?`${campo('nome','Nome completo')}${campo('email','E-mail individual',180,true,'email',criar?'':'readonly')}<h4>Obras sob supervisão</h4>
    <p>Consulta no Painel Geral e acesso de Administração no Controle de Materiais das obras selecionadas, incluindo saldos por NF e estornos. Romaneios apenas para consulta com fotos. Sem gestão de usuários.</p>
    <div class="vinculos">${dados.obras.map(o=>`<label class="marcar"><input type="checkbox" name="obra-${esc(o.id)}" ${map[o.id]?'checked':''} ${!o.ativo&&!map[o.id]?'disabled':''}> ${rotuloObra(o)}${o.ativo?'':' · pausada'}</label>`).join('')}</div>
    ${criar?'<p>Informe o código de uma das obras ao supervisor. Ele cria a própria senha e confirma o e-mail. Você ainda precisa aprovar o pedido em Solicitações.</p>':''}`:`${campo('nome','Nome completo')}${campo('email','E-mail individual',180,true,'email',criar?'':'readonly')}<h4>Permissões por obra</h4>
    ${dados.obras.map(o=>`<label>${rotuloObra(o)}${o.ativo?'':' · pausada'}<select name="obra-${esc(o.id)}" ${!o.ativo?'disabled':''}>
    <option value="">Sem acesso</option>${Object.keys(cargos).filter(c=>c!=='supervisor'&&(c!=='go'||map[o.id]==='go')).map(c=>`<option value="${c}" ${(map[o.id]||(pre===o.id?'almoxarife':''))===c?'selected':''}>${cargos[c]}</option>`).join('')}</select></label>`).join('')||vazio('Cadastre a obra primeiro.')}
    ${criar?'<p>O pré-cadastro não libera a entrada. O Primeiro acesso da pessoa envia a solicitação para você aprovar.</p>':''}`;
  d.innerHTML=`<form><div class="tit"><h2>${o?(criar?'Nova obra':'Editar obra'):sup?(criar?'Novo supervisor':'Editar supervisor'):(criar?'Novo usuário':'Editar usuário')}</h2>${bot('cancelar','Fechar','x','','simples')}</div>
  ${o?campo('nome','Nome da obra')+campo('codigo','Código da obra',44,true,'text',criar?'pattern="[A-Za-z][A-Za-z0-9\\\\x2d]{1,43}" placeholder="Ex. VE-01"':'readonly')+campo('endereco','Endereço',160,false)+campo('responsavel','Responsável',80,false):pessoa}
  <label>Situação<select name="ativo"><option value="1">${o?'Ativa':'Ativo'}</option><option value="0" ${item.ativo===false?'selected':''}>${o?'Pausada':'Bloqueado'}</option></select></label>
  ${api.demo?'<p>Use apenas dados fictícios nesta demonstração.</p>':'<label>Confirme sua senha de administrador<input type="password" name="senha" required autocomplete="current-password"></label>'}
  <output role="alert"></output><div class="acoes">${bot('cancelar','Cancelar')}<button class="forte" type="submit">${i('ok')}Salvar</button></div></form>`;
  d.showModal();
  const form=$('form');
  form.onsubmit=async ev=>{
    ev.preventDefault();if(espera)return;
    const v=k=>form.elements.namedItem(k)?.value.trim()||'',aviso=$('output');
    const x={id:item.id,nome:v('nome'),ativo:v('ativo')==='1',rev:item.rev||0};
    if(!x.nome)return aviso.textContent='Informe o nome.';
    if(o){
      Object.assign(x,{codigo:v('codigo').toUpperCase(),endereco:v('endereco'),responsavel:v('responsavel')});
      if(!/^[A-Z][A-Z0-9-]{1,43}$/.test(x.codigo)||['CONSTRUCTOR','PROTOTYPE'].includes(x.codigo)||criar&&dados.obras.some(b=>b.codigo===x.codigo))return aviso.textContent='Use um código único, começando por letra.';
    }else{
      x.pendente=criar||item.pendente;x.email=v('email').toLowerCase();x.obras=Object.fromEntries(dados.obras.map(o=>[o.id,sup?(form.elements.namedItem('obra-'+o.id)?.checked?'supervisor':''):v('obra-'+o.id)]).filter(([,p])=>p));
      for(const [k,vinc] of Object.entries(map))if(dados.lixeira?.some(p=>p.tipo==='obra'&&p.id===k))x.obras[k]=vinc;
      if(!Object.keys(x.obras).length)return aviso.textContent='Selecione pelo menos uma obra e um cargo.';
      if(criar&&dados.usuarios.some(p=>p.email?.toLowerCase()===x.email))return aviso.textContent='E-mail já cadastrado. Edite o vínculo da conta.';
    }
    espera=true;const sb=form.querySelector('button[type=submit]');sb.disabled=true;
    let senha=form.elements.senha?.value;if(form.elements.senha)form.elements.senha.value='';
    try{await api.salvar(sup?'usuario':tipo,x,senha);d.close();termo='';obraFiltro='';await carregar();mensagem(sup&&criar?'Pré-cadastro salvo. Aguarde o pedido para aprovar a entrada.':api.demo?'Salvo nesta demonstração.':'Alteração salva.')}
    catch{aviso.textContent='Não foi possível salvar. Atualize o painel, confira os campos e tente novamente.'}
    finally{sb.disabled=false;espera=false}
  };
 }
 r.addEventListener('click',async ev=>{
  const b=ev.target.closest('button[data-a]');if(!b||espera)return;
  const {a,id}=b.dataset;
  if(a==='cancelar')return $('dialog').close();
  if(a==='sair'){desligar?.();return api.fechar()}
  if(a==='maisEventos'&&u.geral&&api.maisEventos){
    const v=geracao,n=tamanho+100;
    try{const itens=await api.maisEventos(n);if(v===geracao&&aba==='historico'){dados.eventos=itens;tamanho=n;desenhar()}}
    catch{mensagem('Não foi possível consultar eventos anteriores.')}return
  }
  if(a==='atualizar')return carregar();
  if(['consulta','excel'].includes(a)){
    if(!id||selecionada!==id||!pegar(id)?.ativo||!(u.geral||supervisao)||!api.paraRelatorio||api.demo||api.retrato)return;
    const v=geracao;
    const antes=b.innerHTML;espera=true;b.disabled=true;b.textContent='Preparando…';
    const valida=()=>box.isConnected&&geracao===v&&selecionada===id&&pegar(id)?.ativo&&window.acessoSeguro?.atual()===u;
    Promise.resolve().then(()=>api.paraRelatorio(id)).then(async o=>{
      if(!valida()||o.id!==id||o.pendenteResumo||!o.ativo)throw Error();
      if(a==='consulta')window.ConsultaObra.abrir(o,valida);else await window.RelatorioObra.baixar(o,valida,a);
    }).catch(()=>{if(box.isConnected)mensagem('Relatório indisponível. Atualize a obra e confira a conexão e seu vínculo.')})
    .finally(()=>{espera=false;b.disabled=false;b.innerHTML=antes});
    return;
  }
  if(a==='consultar'&&(u.geral||supervisao)&&Object.hasOwn(modulos,id)){
    modulo=id;limparFiltro();desenhar();$('.operacoes')?.focus?.({preventScroll:true});
    $('.operacoes')?.scrollIntoView?.({block:'start'});return;
  }
  if(a==='maisLinhas'&&modulo){limite+=20;$('#linhasModulo').innerHTML=tabela(prepararLinhas(listaAtiva()));return}
  if(a==='fecharConsulta'){const antigo=modulo;modulo='';limparFiltro();desenhar();r.querySelector('[data-id="'+(antigo==='saldos'?'contratos':antigo)+'"]')?.focus?.();return}
  if(a==='abrir'||Object.hasOwn(abas,a)){modulo='';recorte='';limparFiltro()}
  if(supervisao){
    if(a==='voltarGeral'&&api.demo){box.remove();return api.voltar()}
    if(a==='abrir'&&pegar(id)?.ativo)selecionada=id;
    else if(a==='obras')selecionada='';else return;
    desenhar();box.scrollTop=0;return;
  }
  if(u.geral&&api.demo&&a==='verSupervisor'){
    const p=id?usuario(id):dados.usuarios.find(p=>ativo(p)&&ehSupervisor(p));
    if(!p||!ativo(p)||!ehSupervisor(p))return mensagem('Ative um supervisor para experimentar.');
    box.remove();return api.simularSupervisor(p.id);
  }
  if(u.geral&&api.demo&&a==='simularSupervisor'){
    const p=usuario(id);if(!p?.pendente||!p.ativo||!ehSupervisor(p))return;
    espera=true;
    api.salvar('simular',{nome:p.nome,email:p.email,obra:Object.keys(p.obras)[0]}).then(()=>{
      aba='pedidos';selecionada='';return carregar()
    }).catch(()=>mensagem('Consulte o pedido em Solicitações.')).finally(()=>espera=false);return;
  }
  if(a==='entrar'&&pegar(id)?.ativo){if(!api.demo){desligar?.();box.remove()};return api.entrar(id)}
  if(!u.geral)return;
  if(a==='simularCadastro'&&api.demo)return decidir(null,false,true);
  if(a==='aceitar'||a==='negar'){
    const pedido=pendentes().find(s=>s.id===id);
    if(pedido)return decidir(pedido,a==='aceitar');
    return carregar();
  }
  if(a==='lixeira')return verLixeira();
  if(a==='restaurar'){const p=removidos()[Number(id)];return confirmarMovimento(p?.tipo,p,true)}
  if(a==='excluirObra')return confirmarMovimento('obra',pegar(id));
  if(a==='excluirPessoa'){const p=usuario(id);return confirmarMovimento(p?.pendente?'reserva':'usuario',p)}
  if(a==='novaObra')return editar('obra');
  if(a==='editarObra'&&pegar(id))return editar('obra',pegar(id));
  if(a==='novoSupervisor')return editar('supervisor');
  if(a==='novaPessoa')return editar('usuario',{},id);
  if(a==='editarPessoa'&&usuario(id)&&!usuario(id).geral)return editar('usuario',usuario(id));
  if(a==='abrir'&&pegar(id))selecionada=id;
  else if(Object.hasOwn(abas,a)){aba=a;selecionada='';termo='';obraFiltro=''}
  desenhar();box.scrollTop=0;
 });
 r.innerHTML=estilo+'<p style="padding:40px">Consultando suas obras…</p>';carregar();
 const desligar=api.observar?.(lista=>{
   if(!u.geral||!box.isConnected)return;
   dados.solicitacoes=lista;contador();
   const aqui=$('#pendentes');if(aqui)aqui.innerHTML=avisoPendentes();
   if(aba==='pedidos'&&!selecionada&&!espera&&!$('dialog')?.open)desenhar();
 });
 return {recarregar:carregar};
}
window.PainelObras={abrir,metricas,contaObra,filtrar,esc};
})();
