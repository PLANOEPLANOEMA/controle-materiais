(()=>{window.campoAtivar=(sessao,auth,app,cache)=>{
 const destino=document.getElementById('campo-nav'),cabecalho=document.querySelector('.header-text');
 const obra=document.createElement('span');obra.className='obra-identidade';obra.textContent=sessao.obraNome;cabecalho.append(obra);
 const status=document.createElement('span');status.id='campo-conexao';status.setAttribute('role','status');cabecalho.append(status);
 const conectar=()=>{status.textContent=navigator.onLine?'Com rede':'Sem rede • confira as pendências';status.className=navigator.onLine?'':'off'};
 conectar();addEventListener('online',conectar);addEventListener('offline',conectar);
 if(sessao.geral||sessao.varias){
 const trocar=document.createElement('button');trocar.className='campo-trocar';trocar.textContent=sessao.geral?'Voltar ao painel':'Trocar obra';
 trocar.onclick=()=>{if(confirm('Confira se há dados pendentes. Para proteger as informações, entre novamente para trocar de obra.')){if(sessao.geral)history.replaceState(null,'',location.pathname+'#painel-geral');auth.logout()}};cabecalho.append(trocar)}
// Pedidos e reenvio usam a mesma sessão e a mesma obra do estoque.
 const avisos=document.createElement('div');
 avisos.className='pendencias-campo';avisos.setAttribute('aria-live','polite');
 document.querySelector('main').prepend(avisos);
 const linha=(mensagem,rotulo,acao)=>{
   const el=document.createElement('div'),texto=document.createElement('span'),botao=document.createElement('button');
   texto.textContent=mensagem;botao.type='button';botao.textContent=rotulo;
   botao.onclick=async()=>{if(sessao!==window.currentUser||botao.disabled)return;botao.disabled=true;
    try{await acao()}catch{app.mostrarAlerta('Não foi possível confirmar. Verifique a conexão e tente novamente.','warning')}
    finally{botao.disabled=false}};
   el.append(texto,botao);return el
 };
 if(['admin','almoxarife'].includes(sessao.role)){
   const aviso=document.createElement('div');avisos.append(aviso);
   window.revisarRetirada=()=>{
     aviso.replaceChildren();let p;
     try{p=JSON.parse(cache.getItem('retirada-em-confirmacao')||'null')}catch{return}
     if(!p)return;
     aviso.append(linha('Retirada a confirmar · material '+p.materialId+' · quantidade '+p.quantidade,'Conferir retirada',async()=>{
       if(!confirm('Consultar o recibo e concluir esta retirada caso ainda não esteja registrada?'))return;
       const r=await window.__fb.registrarRetiradaNaNuvem(p);
       if(sessao!==window.currentUser)return;
       cache.removeItem('retirada-em-confirmacao');aviso.replaceChildren();
       const estoque=window.appMateriais;
       estoque.movimentacoes=r.movimentacoes;estoque.materiais=r.materiais;
       estoque.buscarMateriais();estoque.renderizarMovimentacoes();window.appPainelMateriais?.renderizar();
       app.mostrarAlerta('Retirada confirmada uma única vez.','success');
     }));
     aviso.append(linha('Caso não queira reenviar, verifique se já existe recibo.','Verificar e fechar',async()=>{
       const registrada=await window.__fb.conferirRetirada(p.operacao);
       if(sessao!==window.currentUser)return;
       if(!registrada&&!confirm('Sem recibo no servidor. Deixar de reenviar este pedido? Confira o histórico antes de registrar outra retirada.'))return;
       cache.removeItem('retirada-em-confirmacao');aviso.replaceChildren();
       app.mostrarAlerta(registrada?'Retirada já registrada.':'Reenvio cancelado neste aparelho.','success');
     }));
   };
   window.revisarRetirada();
 }
 if(sessao.role==='admin'){
   const lista=document.createElement('div');avisos.append(lista);
   window.atualizarPedidos=async()=>{
     try{
       const ids=await window.gestaoObras.pedidos();
       if(window.currentUser!==sessao)return;
       lista.replaceChildren(...ids.map(id=>linha('Solicitação de estorno · '+id,'Analisar pedido',async()=>{
         const sistema=window.appMateriais;
         const mov=sistema.movimentacoes.find(m=>m.origem==='baixa_kit'&&String(m.idBaixaKit)===id);
         if(!mov)return app.mostrarAlerta('O histórico não confirmou essa baixa. Atualize os dados antes de continuar.','warning');
         if(confirm('Analisar estorno do kit '+(mov.kitNome||id)+'? A próxima tela pede confirmação.'))await sistema.excluirBaixaKit(id);
       })))
     }catch{lista.replaceChildren(linha('Consulta de pedidos indisponível.','Tentar novamente',window.atualizarPedidos))}
   };
   void window.atualizarPedidos();
   addEventListener('online',window.atualizarPedidos);addEventListener('focus',window.atualizarPedidos);
 }

 const opcoes=[
 ['visao-geral','Início','M3 10 12 3l9 7v11h-6v-7H9v7H3z'],
 ['materiais-obra','Estoque','M3 7l9-4 9 4-9 5zM3 7v10l9 5 9-5V7M12 12v10M8 5l9 5'],
 ['entregas-materiais','Equipamentos','M3 17v-3a9 9 0 0 1 6-8.5M15 5.5a9 9 0 0 1 6 8.5v3M9 12V4h6v8M2 17h20v3H2z'],
 ['registros','Romaneios','M6 4H4v18h16V4h-3M9 2h6v5H9zM8 12h8M8 16h6'],
 ['saldo-nf','Notas','M5 3h10l4 4v14H5zM9 11h6m-6 4h6M14 3v5h5'],
 ['menu','Mais','M4 6h16M4 12h16M4 18h16']];
 destino.replaceChildren();
 for(const [id,nome,icone] of opcoes){
   if(id==='registros'&&sessao.role!=='engenharia'&&!sessao.supervisao&&!auth.pode('ver_romaneios'))continue;
   const alvo=document.querySelector(`.mobile-nav-button[data-section="${id}"]`)||document.querySelector(`nav button[data-section="${id}"]`);
   if(id!=='menu'&&(!alvo||alvo.style.display==='none'))continue;
   const b=document.createElement('button');b.dataset.tela=id;
   b.type='button';b.setAttribute('aria-label',nome);b.title=id==='registros'?'Gerenciar Registros':nome;
   b.innerHTML=`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"><path d="${icone}"/></svg>${nome}`;
   b.onclick=()=>{if(id==='menu')return window.toggleMobileMenu();app.showSection(id,alvo);window.closeMobileMenu();window.scrollTo(0,0)};destino.append(b)
 }
 const atualizar=()=>{const id=document.querySelector('section.active')?.id;for(const b of destino.children) b.setAttribute('aria-current',b.dataset.tela===id?'page':'false')};
 const sinal=new MutationObserver(atualizar);document.querySelectorAll('main section').forEach(el=>sinal.observe(el,{attributes:true,attributeFilter:['class']}));atualizar()
}})();
