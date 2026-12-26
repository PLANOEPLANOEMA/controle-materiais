// Consulta e identificação de itens. O valor da etiqueta não confere acesso.
(()=>{
'use strict';
const raiz='https://planoeplanoema.github.io/controle-materiais/#qr=';
const formato=/^[MEL]-[0-9a-f]{32}$/;
const ico='<svg viewBox="0 0 32 32" aria-hidden="true" fill="currentColor"><path fill-rule="evenodd" d="M2 2h12v12H2zM5 5v6h6V5zM18 2h12v12H18zM21 5v6h6V5zM2 18h12v12H2zM5 21v6h6v-6z"/><path d="M7 7h2v2H7zm16 0h2v2h-2zM7 23h2v2H7zm11-5h5v5h-5zm9 0h3v7h-3zm-9 9h4v3h-4zm6-3h3v3h-3zm3 3h3v3h-3z"/></svg>';
const criar=(t,c='',v='')=>{const el=document.createElement(t);el.className=c;el.textContent=v;return el};
const botao=(rotulo,fn,cls='')=>{const b=criar('button',cls,rotulo);b.type='button';b.onclick=fn;return b};
const data=valor=>{const d=new Date(valor);return Number.isFinite(+d)?d.toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}):'Data não informada'};
const numero=v=>v!==null&&v!==''&&Number.isFinite(Number(v))?Number(v).toLocaleString('pt-BR'):'—';
const mesmo=(a,b)=>a!=null&&b!=null&&String(a)===String(b);
const nome=v=>String(v||'').trim().toLocaleLowerCase('pt-BR');
async function chave(s,t,i){
 if(i.id==null || i.id==='')throw Error();
 const fonte=JSON.stringify(['PP1',s.obra,t,String(i.id),String(i.origem??'')]);
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fonte));
 return t+'-'+Array.from(new Uint8Array(bytes).slice(0,16),x=>x.toString(16).padStart(2,'0')).join('');
}
function grafico(valor){
 const q=window.qrcode(0,'M');q.addData(raiz+valor);q.make();
 const n=q.getModuleCount(), a=criar('canvas'),p=8;
 a.width=a.height=(n+8)*p;
 const ctx=a.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,a.width,a.height);
 ctx.fillStyle='#00162e';
 for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))ctx.fillRect((x+4)*p,(y+4)*p,p,p);
 a.setAttribute('role','img');a.setAttribute('aria-label','Código QR da etiqueta');return a;
}
function ativar(s,auth){
 const ativa=()=>!document.body.hidden&&!!s?.uid&&!!s.obra&&s.area==='obra'&&s===window.acessoSeguro?.atual()&&
  ['admin','engenharia','almoxarife','go'].includes(s.role)&&document.body.classList.contains('autorizado');
 if(!ativa()||document.getElementById('pp-leitor'))return;
 const permite=a=>ativa()&&['admin','almoxarife'].includes(s.role)&&auth.pode(a);
 const painel=criar('dialog');painel.id='pp-leitor';painel.setAttribute('aria-labelledby','pp-titulo');
 document.body.append(painel);
 const conteudo=criar('div','pp-corpo'),topo=criar('div','pp-topo'),titulo=criar('h2');
 titulo.id='pp-titulo';const fechar=botao('×',()=>encerrar(),'pp-sair');fechar.setAttribute('aria-label','Fechar');
 topo.append(titulo,fechar);painel.append(topo,conteudo);
 let rodada=0,stream=null,temporizador=null,anterior=null;
 function parar(){
   ++rodada;clearTimeout(temporizador);
   if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
   const video=painel.querySelector('video');if(video)video.srcObject=null;
 }
 function encerrar(){
   parar();conteudo.replaceChildren();if(painel.open)painel.close();
   if(document.body.classList.contains('pp-imprime'))document.body.classList.remove('pp-imprime');anterior?.focus();anterior=null;
 }
 function tela(t){
   parar();if(!ativa()){encerrar();return -1}
   titulo.textContent=t;conteudo.replaceChildren();
   if(!painel.open){anterior=document.activeElement;painel.showModal()}
   painel.scrollTop=0;return rodada;
 }
 const vigente=v=>v===rodada&&ativa()&&painel.open;
 painel.addEventListener('cancel',ev=>{ev.preventDefault();encerrar()});
 addEventListener('pagehide',encerrar);
 document.addEventListener('visibilitychange',()=>{if(document.hidden&&painel.querySelector('video'))encerrar()});
 const observarSessao=new MutationObserver(()=>{
   if(ativa())return;
   observarSessao.disconnect();
   encerrar();
   const entrada=document.getElementById('pp-entrada');
   if(entrada?.open)entrada.close();
 });
 observarSessao.observe(document.body,{attributes:true,attributeFilter:['class','hidden']});
 function erro(t){
   if(tela('Consulta indisponível')<0)return;
   conteudo.append(criar('p','pp-aviso',t),botao('Ler outra etiqueta',ler,'pp-forte'));
 }
 const idObra=s.obra==='vila-emma'?'E014':s.obra.toUpperCase();
 const obra=(s.obraNome||s.obra)+' · '+idObra;
 function etiqueta(t,x,c){
   const tag=criar('div','pp-etiqueta'),box=criar('div','pp-dados'),marca=criar('div','pp-marca'),logo=criar('img');
   logo.alt='Plano&Plano';logo.src='./logo.png';
   marca.append(logo,criar('strong','','Plano&Plano Obras'));
   box.append(marca,criar('b','',x.nome+(x.patrimonio?' · '+x.patrimonio:'')),criar('small','',obra),criar('small','',(t==='M'?'Material':t==='L'?'Lote':'Equipamento')+' · '+c.slice(0,10).toUpperCase()));
   tag.append(box,grafico(c));return tag;
 }
 function impressao(tipo,pairs){
   const permissao=tipo!=='E'?'editar_materiais':'gerenciar_entregas_materiais';
   if(!permite(permissao)||tela('Etiquetas')<0)return;
   const folhas=criar('div','pp-folhas');
   const imprimir=botao('Imprimir',async()=>{
     if(!permite(permissao)||imprimir.disabled)return;
     imprimir.disabled=true;
     try{
       await Promise.all([...folhas.querySelectorAll('img')].map(i=>i.decode?i.decode():Promise.resolve()));
       if(!permite(permissao)||!folhas.isConnected)return;
       document.body.classList.add('pp-imprime');
       if(window.Capacitor?.isNativePlatform?.()){const plugin=window.Capacitor.Plugins?.RelatorioPDF||window.Capacitor.registerPlugin('RelatorioPDF');await plugin.etiquetas({})}
       else window.print();
     }catch{if(folhas.isConnected)folhas.prepend(criar('p','pp-aviso','Não foi possível imprimir. Tente novamente.'))}
     finally{imprimir.disabled=false}
   },'pp-forte');
   for(const [x,c] of pairs)folhas.append(etiqueta(tipo,x,c));
   conteudo.append(imprimir,folhas);
 }
 function ficha(t,x,lista,c,preferido=''){
   if(tela(t==='M'?'Material':t==='L'?'Lote':'Equipamento')<0)return;
   const grupo=criar('div','pp-info'),acoes=criar('div','pp-botoes');
   const movimentos=criar('div','pp-acoes-estoque'),etiquetas=criar('div','pp-acoes-qr');
   function acao(texto,fn,classe){
     const b=botao(texto,fn,classe);
     b.setAttribute('aria-label','Registrar '+texto.toLowerCase());
     movimentos.append(b);
   }
   function rotulo(texto,fn,lote){
     const b=botao(texto,fn);
     b.setAttribute('aria-label',lote?'Etiqueta · '+lote:'Etiqueta');
     if(lote)etiquetas.append(b);
     else etiquetas.prepend(b);
   }
   conteudo.append(criar('small','pp-obra',obra),criar('h3','',x.nome),grupo);
   const linha=(a,b)=>{const l=criar('div');l.append(criar('span','',a),criar('b','',b));grupo.append(l)};
   linha('Etiqueta',c.slice(0,10).toUpperCase());
   const vinculados=lista.filter(m=>mesmo(m.id,x.id));
   if(t==='M'){
     linha('Saldo em estoque',numero(x.quantidade)+' '+(x.unidade||'un.'));
     if(permite('editar_materiais'))acao('Entrada',()=>{
       if(!permite('editar_materiais')||!acoes.isConnected)return;
       encerrar();window.Validade.entrada(x);
     },'pp-entrar');
     if(x.lotes){
       const lotes=[...x.lotes].sort((a,b)=>a.validade.localeCompare(b.validade));
       linha('Saldo válido',numero(lotes.reduce((n,l)=>l.validade>=window.Lotes.dia()?n+Number(l.saldo):n,0)));
       for(const l of lotes.filter(l=>l.saldo||l.codigo===preferido)){
         if(l.pendente){linha(l.codigo?'Lote '+l.codigo+' · sem validade':'Sem lote',numero(l.saldo)+' · A conferir');continue}
         const titulo=(l.codigo===preferido?'✓ ':'')+'Lote '+l.codigo;
         linha(titulo+' · '+window.Lotes.exibir(l.validade)+(l.local?' · '+l.local:''),numero(l.saldo)+' · '+l.status);
         if(permite('editar_materiais'))rotulo('Lote '+l.codigo,async()=>{
           const codigo=await codigoLote(x,l);
           if(acoes.isConnected)impressao('L',[[{...x,nome:x.nome+' · '+l.codigo+' · '+window.Lotes.exibir(l.validade)},codigo]]);
         },l.codigo);
       }
     }
     if(permite('registrar_retirada')&&Number(x.quantidade)>0)acao('Retirada',()=>{
       if(!permite('registrar_retirada')||!acoes.isConnected)return;
       const local=window.appMateriais?.materiais?.find(m=>mesmo(m.id,x.id));
       if(!local||!Array.isArray(local.lotes)!==!Array.isArray(x.lotes)||(local.lotes&&
          (local.lotes.length!==x.lotes.length||local.lotes.some(l=>!x.lotes.some(b=>l.codigo===b.codigo&&l.saldo===b.saldo&&l.validade===b.validade))))||String(local.dataCriacao||'')!==String(x.origem||'')||Number(local.quantidade)!==Number(x.quantidade))
         return erro('O estoque mudou. Atualize os materiais e escaneie novamente.');
       encerrar();window.appMateriais.abrirModalRetirada(local.id,preferido);
     },'pp-forte');
     const listaMov=criar('div','pp-movs');
     conteudo.append(criar('h4','','Movimentações deste material'),listaMov);
     const mov=vinculados.filter(m=>!x.origem||!(Date.parse(m.quando)<Date.parse(x.origem))).sort((a,b)=>Date.parse(b.quando)-Date.parse(a.quando));
     if(!mov.length)listaMov.append(criar('p','','Nenhuma movimentação vinculada.'));
     let n=0;
     const mais=botao('Mostrar mais',adicionar);
     function adicionar(){
       mais.remove();
       for(const m of mov.slice(n,n+15)){
         const tipo=m.tipo==='entrada'?'Entrada':m.tipo==='saida'?'Saída':m.tipo==='estorno'?'Estorno':'Registro';
         const row=criar('div');row.append(criar('span','',data(m.quando)),criar('b','',tipo+' · '+numero(m.quantidade)+(m.lotes?' · '+m.lotes:'')));listaMov.append(row);
       }
       n+=15;if(mov.length>n)listaMov.append(mais);
     }
     adicionar();
   }else{
     if(x.patrimonio)linha('Patrimônio',x.patrimonio);
     const ativos=vinculados.filter(i=>i.status==='Em uso');
     const incerto=ativos.length>1||vinculados.some(i=>!['Em uso','Concluído'].includes(i.status))
       ||lista.some(m=>!m.id&&m.status!=='Concluído'&&nome(m.nome)===nome(x.nome));
     linha('Situação',incerto?'Conferir vínculo':ativos.length?'Em uso':'Sem empréstimo ativo');
     if(!incerto&&ativos.length===1){
       const it=ativos[0];
       if(permite('gerenciar_entregas_materiais')){
         linha('Quem recebeu',it.recebedor||'Não informado');
         if(it.empresa)linha('Empresa',it.empresa);
       }
       linha('Retirada',[it.data?.split('-').reverse().join('/'),it.horario].filter(Boolean).join(' · ')||'Sem data');
     }
   }
   if(permite(t==='M'?'editar_materiais':'gerenciar_entregas_materiais'))rotulo(t==='M'?'Material':'Equipamento',()=>impressao(t,[[x,c]]));
   if(movimentos.childElementCount)acoes.append(movimentos);
   if(etiquetas.childElementCount){
     const bloco=criar('div','pp-rotulos'),cabecalho=criar('h4','pp-rotulos-titulo','Etiquetas QR');
     const simbolo=criar('span');simbolo.innerHTML=ico;cabecalho.prepend(simbolo);
     etiquetas.setAttribute('role','group');etiquetas.setAttribute('aria-label','Etiquetas QR');
     bloco.append(cabecalho,etiquetas);acoes.append(bloco);
   }
   conteudo.append(acoes,botao('Escanear outro item',ler,'pp-reler'));
 }
 const codigoLote=(x,l)=>chave(s,'L',{...x,origem:JSON.stringify([x.origem||'',l.codigo])});
 async function consulta(t,op={}){
   const v=tela('Consultando');
   if(v<0)return;
   conteudo.append(criar('p','','Conferindo os dados da obra…'));
   try{
     const {itens,movimentos}=await window.__fb.dadosEtiqueta(t==='L'?'M':t);
     if(t==='L'){
       const pares=await Promise.all(itens.flatMap(x=>(x.lotes||[]).filter(l=>!l.pendente).map(async l=>[x,l.codigo,await codigoLote(x,l)])));
       if(!vigente(v))return;
       const encontrados=pares.filter(p=>p[2]===op.codigo);
       if(encontrados.length!==1)return erro('Lote não encontrado nesta obra.');
       const [x,l]=encontrados[0],cm=await chave(s,'M',x);
       if(vigente(v))ficha('M',x,movimentos,cm,l);return;
     }
     if(!vigente(v))return;
     const escolhidos=itens.filter(x=>op.id===undefined||mesmo(x.id,op.id));
     const catalogo=await Promise.all(escolhidos.map(async x=>[x,await chave(s,t,x)]));
     if(!vigente(v))return;
     if(op.todos&&catalogo.length&&new Set(catalogo.map(p=>p[1])).size===catalogo.length)return impressao(t,catalogo);
     const hits=catalogo.filter(p=>!op.codigo||p[1]===op.codigo);
     if(hits.length!==1||itens.filter(x=>mesmo(x.id,hits[0][0].id)).length!==1)return erro('Item não identificado nesta obra. Confira a etiqueta e a obra selecionada.');
     ficha(t,hits[0][0],movimentos,hits[0][1]);
   }catch{if(vigente(v))erro('Não foi possível confirmar o cadastro. Confira sua conexão e o acesso a esta obra.')}
 }
 function identificar(texto){
   if(!ativa())return encerrar();
   if(typeof texto!=='string'||!texto.startsWith(raiz)||!formato.test(texto.slice(raiz.length)))return erro('Este QR Code não é uma etiqueta do Plano&Plano Obras.');
   const codigo=texto.slice(raiz.length);
   return consulta(codigo[0],{codigo});
 }
 function extrair(el,w,h,quadrado){
   const lado=Math.min(w,h),fw=quadrado?lado:w,fh=quadrado?lado:h;
   if(!fw||!fh)return;
   const k=Math.min(1,1100/Math.max(fw,fh)),canvas=criar('canvas');
   canvas.width=Math.round(fw*k);canvas.height=Math.round(fh*k);
   const ctx=canvas.getContext('2d',{willReadFrequently:true});
   ctx.drawImage(el,(w-fw)/2,(h-fh)/2,fw,fh,0,0,canvas.width,canvas.height);
   const d=ctx.getImageData(0,0,canvas.width,canvas.height);
   return window.jsQR(d.data,d.width,d.height,{inversionAttempts:'dontInvert'})?.data;
 }
 async function ler(){
   const v=tela('Escanear');if(v<0)return;
   const caixa=criar('div','pp-camera'),video=criar('video'),msg=criar('p','','Centralize o QR Code dentro do quadrado.');
   video.muted=true;video.setAttribute('playsinline','');caixa.append(video);
   const arquivo=criar('input');arquivo.type='file';arquivo.accept='image/png,image/jpeg,image/webp';arquivo.hidden=true;
   arquivo.onchange=async()=>{
     const f=arquivo.files?.[0];if(!f||!vigente(v))return;
     const url=URL.createObjectURL(f);
     try{
       if(!['image/png','image/jpeg','image/webp'].includes(f.type)||f.size>16000000)throw Error();
       const img=new Image();img.src=url;await img.decode();if(!vigente(v))return;
       const lido=extrair(img,img.naturalWidth,img.naturalHeight,false);
       if(lido)return identificar(lido);
       msg.textContent='Não foi possível ler. Aproxime o código e tente outra vez.';
     }catch{msg.textContent='Escolha uma foto nítida de até 16 MB.'}finally{URL.revokeObjectURL(url);arquivo.value=''}
   };
   conteudo.append(caixa,msg,arquivo,botao('Ler de uma imagem',()=>arquivo.click()));
   try{
     const cam=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280}},audio:false});
     if(!vigente(v)||document.hidden){cam.getTracks().forEach(t=>t.stop());return}
     stream=cam;video.srcObject=cam;await video.play();
     const quadro=()=>{
       if(!vigente(v)){if(v===rodada)encerrar();return}
       try{const txt=extrair(video,video.videoWidth,video.videoHeight,true);if(txt)return identificar(txt)}
       catch{parar();erro('Falha ao ler a câmera. Abra o leitor novamente.');return}
       temporizador=setTimeout(quadro,220);
     };quadro();
   }catch{
     if(vigente(v)){
       stream?.getTracks().forEach(t=>t.stop());stream=null;
       caixa.classList.add('pp-sem-camera');caixa.append(criar('span','','Câmera indisponível'));
       msg.textContent='Permita o uso da câmera ou escolha uma foto do QR Code.';
     }
   }
 }
 const bot=botao('',ler,'pp-scan');bot.setAttribute('aria-label','Escanear QR Code');bot.innerHTML=ico;
 const nav=document.getElementById('campo-nav');
 nav.insertBefore(bot,nav.querySelector('[data-tela="registros"]'));
 for(const b of document.querySelectorAll('[data-pp-qr][data-todos]'))b.hidden=!permite(b.dataset.ppQr==='M'?'editar_materiais':'gerenciar_entregas_materiais');
 const web=bot.cloneNode(true);web.classList.add('pp-web');web.onclick=ler;
 document.querySelector('.header-text').append(web);
 document.addEventListener('click',ev=>{
   const b=ev.target.closest?.('[data-pp-qr]');if(!b||!ativa())return;
   const t=b.dataset.ppQr;if(!['M','E'].includes(t))return;
   if(b.hasAttribute('data-todos')&&!permite(t==='M'?'editar_materiais':'gerenciar_entregas_materiais'))return;
   consulta(t,b.hasAttribute('data-todos')?{todos:true}:{id:b.dataset.item});
 });
 const deFora=()=>{
   if(!location.hash.startsWith('#qr='))return;
   const txt=location.hash.slice(4);history.replaceState(null,'',location.pathname+location.search);
   identificar(raiz+txt);
 };
 addEventListener('hashchange',deFora);deFora();
}
window.Etiquetas=Object.freeze({ativar});
})();
