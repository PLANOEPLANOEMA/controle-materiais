import './operacao.js?v=38';
import { app, atual, confirmarAdmin, sair } from './acesso.js?v=33';
import {getAuth, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js';
import {getFirestore, collection, doc, getDocsFromServer, getDocFromServer, runTransaction, addDoc, serverTimestamp, onSnapshot, query, limit, orderBy} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js';
const db=getFirestore(app), auth=getAuth(app);
auth.languageCode='pt-BR';
const ler=(...c)=>getDocFromServer(doc(db,...c));
const naTela=x=>({...x.data(),id:x.id});
// O Firestore mantém a chave histórica da obra. Nunca atribuir acesso por código.
const idSolicitado=valor=>{
 const codigo=typeof valor==='string'?valor.trim().toLowerCase():'';
 return codigo==='e014'?'vila-emma':codigo;
};
const codigoObra=(id,codigo)=>id==='vila-emma'?'E014':codigo;
const obraNaTela=x=>{
 const o=naTela(x);
 return {...o,codigo:codigoObra(o.id,o.codigo)};
};
const idObra=id=>/^[a-z][a-z0-9-]{1,43}$/.test(id)&&!['constructor','prototype'].includes(id);
function evento(u,tipo,obra='',alvo='') {
  return {uid:u.uid,evento:tipo,obra,alvo,quando:serverTimestamp(),
    origem:document.body.classList.contains('capacitor')?'Aplicativo':'Site'};
}
export async function registrar(u,tipo){
 if(u!==atual() || !u?.obra || tipo!=='entrada')throw Error();
 await addDoc(collection(db,'auditoria'),evento(u,tipo,u.obra));
}
export async function solicitarEstorno(u,id) {
 if(u!==atual()||u.role!=='almoxarife'||!/^[\w-]{1,80}$/.test(id))throw Error();
 const r=doc(db,'obras',u.obra,'pedidos',id);
 await runTransaction(db,async tx=>{
   const recibo=await tx.get(u.obra==='vila-emma'?doc(db,'controle','baixa_kit_'+id):doc(db,'obras',u.obra,'controle','baixa_kit_'+id));
   if(!recibo.exists()||recibo.data().estornadoEm)throw Error();
   const anterior=await tx.get(r);
   if(anterior.exists())return;
   tx.set(r,{uid:u.uid,quando:serverTimestamp()});
   tx.set(doc(collection(db,'auditoria')),evento(u,'pedido',u.obra,id));
 });
}
export async function pedidos(){
 const u=atual();if(u?.role!=='admin'||!u.obra)return [];
 const pedidos=await getDocsFromServer(collection(db,'obras',u.obra,'pedidos'));
 return u===atual()?pedidos.docs.map(x=>x.id):[];
}
// Pedido próprio com e-mail verificado. Nem o cadastro nem a reserva dão acesso.
function pedirDados(){
 return new Promise(resolve=>{
   const d=document.createElement('dialog');d.className='inicio-conta';
   d.innerHTML='<form><h2>Solicitar acesso</h2><p>O administrador geral receberá seu nome, seu e-mail verificado e o código da obra. Somente ele poderá liberar a entrada e definir seu cargo.</p><label>Nome completo<input required maxlength="80" name="nome" autocomplete="name"></label><label>Código da obra<input name="codigo" required maxlength="44" placeholder="Digite o código da sua obra" autocapitalize="none"></label><output role="alert"></output><button type="submit">Enviar solicitação</button><button type="button">Cancelar</button></form>';
   let valor=null;
   d.onclose=()=>{d.remove();resolve(valor)};
   const f=d.querySelector('form');
   f.onsubmit=e=>{
     e.preventDefault();
     const nome=f.elements.nome.value.trim(),obra=f.elements.codigo.value.trim().toLowerCase();
     if(!nome||!idObra(obra)){d.querySelector('output').textContent='Revise o nome e o código informado.';return}
     valor={nome,obra};d.close();
   };
   d.querySelector('button[type=button]').onclick=()=>d.close();
   document.body.append(d);d.showModal();
 });
}
export async function enviarPrimeiroPedido(user,nome,obra){
 obra=idSolicitado(obra);
 if(!user?.uid || user.uid!==auth.currentUser?.uid || !user.email || !nome.trim() || nome.length>80 || !idObra(obra))throw Error();
 const ref=doc(db,'solicitacoes',user.uid);
 await runTransaction(db,async tx=>{
   if(auth.currentUser?.uid!==user.uid)throw Error();
   tx.set(ref,{uid:user.uid,email:user.email,nome:nome.trim(),obra,status:'pendente',quando:serverTimestamp()});
 });
}
export async function solicitarCadastro(user,formulario=pedirDados){
 if(!user.emailVerified||!user.email||user.uid!==auth.currentUser?.uid)throw Error();
 const ref=doc(db,'solicitacoes',user.uid);
 const anterior=await getDocFromServer(ref);
 if(anterior.exists())return anterior.data().status;
 const info=await formulario();if(!info)return 'cancelada';
 const obra=idSolicitado(info.obra);
 if(!idObra(obra)||!info.nome.trim()||info.nome.length>80)throw Error();
 return runTransaction(db,async tx=>{
   const [pedido,acesso]=await Promise.all([tx.get(ref),tx.get(doc(db,'acessos',user.uid))]);
   if(user.uid!==auth.currentUser?.uid||acesso.exists())throw Error();
   if(pedido.exists())return pedido.data().status;
   tx.set(ref,{uid:user.uid,email:user.email,nome:info.nome.trim(),obra,status:'pendente',quando:serverTimestamp()});
   return 'pendente';
 });
}
const pedidoNaTela=x=>{
 const d=naTela(x);
 return {...d,obra:d.obraAutorizada||idSolicitado(d.obra),quando:d.quando?.toMillis?.()||Number(d.quando)||0,decididoEm:d.decididoEm?.toMillis?.()||0};
};
async function decidir(u,item){
 if(!u?.geral||u.role!=='geral'||u.obra||atual()!==u||!item.id||item.id===u.uid||typeof item.aprovar!=='boolean')throw Error();
 const ref=doc(db,'solicitacoes',item.id),dest=doc(db,'acessos',item.id);
 await runTransaction(db,async tx=>{
   const [pedido,acesso]=await Promise.all([tx.get(ref),tx.get(dest)]);
   const s=pedido.data();
   if(!pedido.exists()||s.status!=='pendente'||s.uid!==item.id||acesso.exists()||s.uid===u.uid)throw Error();
   const status=item.aprovar?'aprovada':'recusada';
   const extra={status,decididoPor:u.uid,decididoEm:serverTimestamp(),obraAutorizada:'',cargo:''};
   if(item.aprovar){
     if(!idObra(item.obra)||!['admin','engenharia','almoxarife','supervisor'].includes(item.cargo))throw Error();
     const prev=doc(db,'reservas',s.email.toLowerCase());
     const [o,reserva]=await Promise.all([tx.get(doc(db,'obras',item.obra)),tx.get(prev)]);
     if(!o.exists()||o.data().ativo!==true||reserva.exists()&&reserva.data().ativo!==true)throw Error();
     let obras={[item.obra]:item.cargo};
     const convite=reserva.data();
     if(item.cargo==='supervisor'){
       if(!convite||convite.email!==s.email.toLowerCase()||convite.rev!==item.revisao ||
          !Object.hasOwn(convite.obras,item.obra)||Object.keys(convite.obras).length>40)throw Error();
       obras=convite.obras;
       for(const [id,papel] of Object.entries(obras)){
         if(!idObra(id)||papel!=='supervisor'||!(await tx.get(doc(db,'obras',id))).data()?.ativo)throw Error();
       }
     }else if(Object.values(convite?.obras||{}).includes('supervisor'))throw Error();
     extra.obraAutorizada=item.obra;extra.cargo=item.cargo;
     tx.set(dest,{ativo:true,nome:s.nome,email:s.email,obras,controladoria:false,rev:1});
     if(reserva.exists())tx.delete(prev);
   }
   if(atual()!==u||!u.geral||u.role!=='geral')throw Error();
   tx.update(ref,extra);
   tx.set(doc(db,'auditoria','decisao_'+s.uid),evento(u,status,extra.obraAutorizada||s.obra,s.uid));
 });
}

export function primeiro(){
 if(atual()||auth.currentUser)return;
 const d=document.createElement('dialog');d.className='inicio-conta';
 d.innerHTML='<form><h2>Conta individual</h2><p>Cadastre seu e-mail, confirme o link recebido e entre para solicitar acesso à obra. Para recuperar uma senha, informe apenas o e-mail.</p><label>E-mail<input type="email" autocomplete="username" required></label><label>Nova senha<input autocomplete="new-password" type="password" minlength="12" placeholder="12 caracteres ou mais"></label><output role="status"></output><button type="submit">Criar conta e verificar e-mail</button><button id="recuperar" type="button">Recuperar senha</button><button id="sair" type="button">Fechar</button></form>';
 document.body.append(d);d.showModal();
 const [email,senha]=d.querySelectorAll('input'),saida=d.querySelector('output');
 d.querySelector('#sair').onclick=()=>d.close();d.onclose=()=>d.remove();
 const executar=async novo=>{
   if(!email.reportValidity())return;
   if(novo){senha.required=true;if(!senha.reportValidity())return}
   d.querySelectorAll('button').forEach(b=>b.disabled=true);
   try {
     const mail=email.value.trim().toLowerCase();
     if(novo){
       const cred=await createUserWithEmailAndPassword(auth,mail,senha.value);
       senha.value='';await sendEmailVerification(cred.user);
     }else await sendPasswordResetEmail(auth,mail);
     saida.textContent='Confira seu e-mail e siga as instruções. Depois de verificar o e-mail, entre para pedir acesso ao administrador geral.';
   } catch {saida.textContent='Não foi possível concluir. Confira a conexão ou solicite a recuperação.'}
   finally {senha.value='';await signOut(auth).catch(()=>{}); d.querySelectorAll('button').forEach(b=>b.disabled=false)}
 };
 d.querySelector('form').onsubmit=e=>{e.preventDefault();executar(true)};
 d.querySelector('#recuperar').onclick=()=>executar(false);
}
// A leitura consistente e a publicação do resumo usam a mesma transação.
// O resumo é reconstruído pela lista de campos operacionais, sem copiar documentos.
async function consolidar(u,id,viva,publicar){
 const conferir=()=>{if(!viva()||atual()!==u||!u.geral||u.role!=='geral'||u.obra||!idObra(id))throw Error()};
 conferir();
 const op=globalThis.Operacao;
 const obtido=await runTransaction(db,async tx=>{
   conferir();
   const [perfil,obra]=await Promise.all([tx.get(doc(db,'acessos',u.uid)),tx.get(doc(db,'obras',id))]);
   if(perfil.data()?.ativo!==true||perfil.data()?.geral!==true||obra.data()?.ativo!==true)throw Error();
   const docs=Object.fromEntries(await Promise.all(op.chaves.map(async k=>{
     const ref=id==='vila-emma'?doc(db,'controle',k):doc(db,'obras',id,'controle',k);
     return [k,(await tx.get(ref)).data()];
   })));
   conferir();
   const dados=op.montar(docs);
   if(publicar){
     const resumo=op.montar(docs,true);
     if(new Blob([JSON.stringify(resumo)]).size>850000)throw Error();
     if(Array.isArray(docs.dados?.registros))tx.set(doc(db,'obras',id,'painel','romaneios'),{versao:1,quando:serverTimestamp(),registros:comFotos(resumo.romaneios,docs.dados.registros)});
     tx.set(doc(db,'obras',id,'painel','resumo'),{versao:1,quando:serverTimestamp(),resumo});
   }
   return {...obraNaTela(obra),...dados,entregas:(docs.entregas_materiais?.registros||[]).map(()=>({})),horaConsulta:Date.now()};
 });
 conferir();
 return obtido;
}
async function carregar(u,ids,viva){
 if(!viva())throw Error();
 if(!u.geral) {
   const obras=(await Promise.all(ids.map(async id=>{const x=await ler('obras',id);return x.exists()?obraNaTela(x):null}))).filter(o=>o?.ativo);
   return {obras,usuarios:[],eventos:[]};
 }
 const lista=async c=>(await getDocsFromServer(collection(db,c))).docs.map(c==='obras'?obraNaTela:naTela);
 const [todas,contas,convites,pedidos,log]=await Promise.all([lista('obras'),lista('acessos'),lista('reservas'),getDocsFromServer(collection(db,'solicitacoes')),
  getDocsFromServer(query(collection(db,'auditoria'),orderBy('quando','desc'),limit(100)))]);
 const lixeira=[];
 const separar=(lista,tipo)=>lista.filter(p=>{
   if(!p.exclusao||p.geral||p.ativo!==false)return true;
   lixeira.push({tipo,id:p.id,nome:p.nome,codigo:p.codigo,email:p.email,rev:p.rev,quando:p.exclusao.quando?.toMillis?.()||0});
   return false;
 });
 const obras=separar(todas,'obra'),perfis=separar(contas,'usuario'),reservas=separar(convites,'reserva');
 for(const o of obras) {
   if(!viva())throw Error();
   if(!o.ativo)continue;
   try {Object.assign(o,await consolidar(u,o.id,viva,true))}
   catch {
     if(!viva()||atual()!==u)throw Error();
     try{Object.assign(o,await consolidar(u,o.id,viva,false),{syncFalhou:true})}
     catch{Object.assign(o,{syncFalhou:true,pendenteResumo:true})}
   }
 }
 if(!viva())throw Error();
 return {obras,lixeira,solicitacoes:pedidos.docs.map(pedidoNaTela),usuarios:[...perfis.filter(p=>p.geral===true||Object.keys(p.obras||{}).length),...reservas.map(p=>({...p,pendente:true}))],
   eventos:log.docs.map(x=>({...naTela(x),quando:x.data().quando.toMillis()}))};
}
// Exclusão lógica. Restaurar não reativa vínculos. Um novo acesso exige edição explícita.
async function moverLixeira(u,tipo,item,restaurar,senha){
 const col={obra:'obras',usuario:'acessos',reserva:'reservas'};
 const apto=()=>atual()===u&&u.geral===true&&u.role==='geral'&&!u.obra&&auth.currentUser?.uid===u.uid;
 if(!apto()||!Object.hasOwn(col,tipo)||!item?.id||item.id.includes('/')||item.id===u.uid||
    typeof restaurar!=='boolean'||!senha||!await confirmarAdmin(senha)||!apto())throw Error();
 const ref=doc(db,col[tipo],item.id);
 await runTransaction(db,async tx=>{
   const [ant,perfil]=await Promise.all([tx.get(ref),tx.get(doc(db,'acessos',u.uid))]);
   const x=ant.data(),p=perfil.data();
   if(!apto()||!p?.ativo||!p.geral||!x||x.geral||!!x.exclusao!==restaurar||
      (x.rev||0)!==(item.rev||0)||restaurar&&x.ativo!==false)throw Error();
   const log=restaurar?doc(db,'auditoria','volta_'+x.exclusao.log):doc(collection(db,'auditoria'));
   const proximo={...x,ativo:false,rev:(x.rev||0)+1};
   if(restaurar)delete proximo.exclusao;
   else proximo.exclusao={quando:serverTimestamp(),log:log.id};
   tx.set(ref,proximo);
   tx.set(log,evento(u,(restaurar?'restaurar-':'excluir-')+tipo,tipo==='obra'?item.id:'',tipo==='obra'?'':tipo==='reserva'?'reserva':item.id));
 });
}
async function salvar(u,tipo,item,senha){
 if(!u.geral || u.role!=='geral' || u.obra || atual()!==u || !await confirmarAdmin(senha))throw Error('Confirmação recusada.');
 if(tipo==='decisao')return decidir(u,item);
 const obra=tipo==='obra';
 if(!obra&&tipo!=='usuario')throw Error();
 const criar=!item.id;
 const id=criar?(obra?item.codigo.toLowerCase():item.email.toLowerCase()):item.id;
 if(obra&&(!idObra(id)||(criar&&idSolicitado(id)!==id)))throw Error('Código inválido.');
 const reserva=!obra&&(criar||item.pendente);
 const ref=doc(db,obra?'obras':reserva?'reservas':'acessos',id);
 await runTransaction(db,async tx=>{
   const existe=await tx.get(ref),ant=existe.data();
   if(u!==atual() || existe.exists()===criar || ant?.exclusao || ant?.geral===true || (ant && (ant.rev||0)!==(item.rev||0)))throw Error('Cadastro desatualizado ou duplicado.');
   const comum={nome:item.nome.trim(),ativo:item.ativo===true,rev:(ant?.rev||0)+1};
   if(!comum.nome||comum.nome.length>80)throw Error();
   let registro;
   if(obra)registro={...comum,codigo:id.toUpperCase(),endereco:item.endereco.trim(),responsavel:item.responsavel.trim()};
   else {
     const email=item.email.trim().toLowerCase(),vinculos=item.obras;
     if(!/^[^\s/@]+@[^\s/@]+\.[^\s/@]+$/.test(email)||ant&&ant.email!==email||!Object.keys(vinculos).length)throw Error();
     const papeis=Object.values(vinculos);
     const supervisao=papeis.includes('supervisor');
     if(papeis.length>40||supervisao&&(ant?.controladoria||papeis.some(c=>c!=='supervisor')))throw Error();
     if(ant&&supervisao!==Object.values(ant.obras||{}).includes('supervisor'))throw Error();
     for(const [chave,p] of Object.entries(vinculos)){
       if(!idObra(chave)||!(supervisao||['admin','almoxarife','engenharia'].includes(p)||(p==='go'&&ant?.obras?.[chave]==='go')))throw Error();
       const obraAtiva=await tx.get(doc(db,'obras',chave));
       if(!obraAtiva.exists()||(!obraAtiva.data().ativo&&ant?.obras?.[chave]!==p))throw Error('Obra inativa.');
     }
     registro={...comum,email,obras:vinculos,controladoria:ant?.controladoria===true};
   }
   tx.set(ref,registro);
   tx.set(doc(collection(db,'auditoria')),evento(u,(criar?'novo-':'editar-')+tipo,obra?id:'',reserva?'reserva':id));
 });
}
// A supervisão permanece no painel. Não abre uma sessão operacional por obra.
async function supervisao(u,ids,viva){
 if(!viva()||atual()!==u||u.geral||u.role!=='supervisor'||u.obra)throw Error();
 await addDoc(collection(db,'auditoria'),evento(u,'supervisao'));
 if(!viva())throw Error();
 return new Promise((resolve,reject)=>{
   let fim=false,parar=[];
   const fechar=(motivo)=>{
     if(fim)return;
     fim=true;parar.splice(0).forEach(f=>f());
     if(motivo==='obra'||motivo==='validacao'){
       try{window.sessionStorage?.setItem('motivo-saida-obra',motivo)}catch{}
     }
     document.body.hidden=true;
     sair().catch(()=>{}).finally(()=>location.reload());reject(Error());
   };
   const carregar=async(alvo)=>{
     if(fim||!viva()||atual()!==u)throw Error();
     const obras=[];
     for(const id of alvo?[alvo]:ids){
       if(fim||!viva()||!idObra(id))throw Error();
       try{
         const o=(await ler('obras',id)).data();
         if(!o?.ativo)continue;
         const rec=(await ler('obras',id,'painel','resumo')).data();
         const obra={id,nome:o.nome,codigo:codigoObra(id,o.codigo),ativo:true};
         // O resumo não dá ao supervisor acesso ao texto nem aos arquivos.
         try{
           const diario=await getDocsFromServer(collection(db,'obras',id,'indicadoresDiario'));
           const cont={abertos:0,urgentes:0,pendencias:0,concluidos:0};
           for(const item of diario.docs){
             const d=item.data();
             if(d.situacao==='Resolvido'){cont.concluidos++;continue}
             cont.abertos++;
             if(d.tipo==='Pendência')cont.pendencias++;
             if(d.prioridade==='Urgente')cont.urgentes++;
           }
           obra.diario=cont;
         }catch{obra.diario=null}
         if(rec?.versao!==1||!rec.resumo||!rec.quando?.toMillis?.()){
           obras.push({...obra,pendenteResumo:true});continue;
         }
         const r=rec.resumo;
         if(!['materiais','movimentos','equipamentos','emprestados','romaneios','contratos','saldos'].every(k=>Array.isArray(r[k]))) throw Error();
         obras.push({...r,...obra,horaResumo:rec.quando.toMillis()});
       }catch(err){if(err?.code!=='permission-denied')throw err}
     }
     if(fim||!viva()||atual()!==u)throw Error();
     return {obras,usuarios:[],eventos:[]};
   };
   // Ao pausar a obra ou perder uma autorização, descartar todo o painel.
   const observar=fn=>{
     for(const id of ids){
       const ref=doc(db,'obras',id);
       let viuAtiva=false;
       parar.push(onSnapshot(ref,s=>{
         if(fim||!viva()||s.metadata?.fromCache)return;
         if(s.data()?.ativo!==true){if(viuAtiva)fechar("obra");return}
         viuAtiva=true;
       },err=>{if(viuAtiva||err?.code!=='permission-denied')fechar('validacao')}));
     }
     return ()=>parar.splice(0).forEach(f=>f());
   };
   const paraRelatorio=async id=>{
     const conferir=()=>{if(fim||!viva()||atual()!==u||!ids.includes(id)||!idObra(id))throw Error()};
     conferir();
     const p=(await ler('acessos',u.uid)).data();
     if(!p?.ativo||p.geral||p.controladoria||p.obras?.[id]!=='supervisor'||Object.values(p.obras).some(v=>v!=='supervisor'))throw Error();
     const [o]=(await carregar(id)).obras;
     conferir();
     if(!o?.ativo||o.id!==id||o.pendenteResumo||!Array.isArray(o.ausentes))throw Error();
     return o;
   };
   window.PainelObras.abrir({u,carregar:()=>carregar(),fechar,observar,paraRelatorio});
 });
}
export async function escolher(u,ids,viva){
 if(u.role==='supervisor'&&window.areaLogin==='obra'){
   // Buscar cada obra pelo vínculo, sem ler a lista geral ou depender do resumo.
   const valida=()=>viva()&&atual()===u&&!u.geral&&!u.obra;
   const carregarAtivas=async()=>{
     if(!valida())throw Error();
     const lista=await Promise.all(ids.map(async id=>{
       if(!idObra(id))throw Error();
       try{
         const snap=await ler('obras',id);
         return snap.exists()&&snap.data()?.ativo===true?obraNaTela(snap):null;
       }catch(e){if(e?.code==='permission-denied')return null;throw e}
     }));
     if(!valida())throw Error();
     return lista.filter(Boolean);
   };
   const obras=await carregarAtivas();
   if(!obras.length)throw Object.assign(Error(),{pedido:'semObra'});
   if(obras.length===1&&ids.length===1)return obras[0].id;
   return new Promise((resolve,reject)=>{
     let inicial=obras;
     window.PainelObras.abrir({
       u:{...u,role:'escolha'},produto:true,operacaoSupervisor:true,
       carregar:async()=>{
         const visiveis=inicial||await carregarAtivas();inicial=null;
         if(!valida())throw Error();
         return {obras:visiveis,usuarios:[],eventos:[]};
       },
       entrar:id=>valida()&&idObra(id)&&ids.includes(id)?resolve(id):reject(Error()),
       fechar:()=>{sair().finally(()=>location.reload());reject(Error())}
     });
   });
 }
 if(u.geral&&window.areaLogin==='obra'){
   const obras=(await getDocsFromServer(collection(db,'obras'))).docs.map(obraNaTela).filter(o=>o.ativo);
   if(!viva()||!obras.length)throw Error();
   if(obras.length===1)return obras[0].id;
   return new Promise((resolve,reject)=>window.PainelObras.abrir({
      u:{...u,geral:false,role:'escolha'},carregar:async()=>({obras,usuarios:[],eventos:[]}),
      entrar:id=>viva()&&obras.some(o=>o.id===id)?resolve(id):reject(Error()),
      fechar:()=>{sair().finally(()=>location.reload());reject(Error())}
   }));
 }
 if(u.role==='supervisor')return supervisao(u,ids,viva);
 if(u.geral)await addDoc(collection(db,'auditoria'),evento(u,'painel'));
 if(!viva())throw Error();
 return new Promise((resolve,reject)=>{
   window.PainelObras.abrir({u,lixeira:(...args)=>moverLixeira(u,...args),paraRelatorio:id=>consolidar(u,id,viva,false),observar:u.geral?fn=>onSnapshot(collection(db,'solicitacoes'),s=>{
      if(viva()&&!s.metadata?.fromCache&&s.docs)fn(s.docs.map(pedidoNaTela));
     },()=>{if(viva())sair().finally(()=>location.reload())}):undefined,carregar:()=>carregar(u,ids,viva),
     maisEventos:async n=>{
       if(!u.geral||!viva()||atual()!==u||!Number.isSafeInteger(n)||n<100)throw Error();
       const snap=await getDocsFromServer(query(collection(db,'auditoria'),orderBy('quando','desc'),limit(n)));
       if(!viva()||atual()!==u)throw Error();
       return snap.docs.map(x=>({...naTela(x),quando:x.data().quando.toMillis()}));
     },salvar:(...args)=>salvar(u,...args),
     entrar:id=>viva()?resolve(id):reject(Error()),fechar:()=>{sair().finally(()=>location.reload());reject(Error())}});
 });
}


// Engenharia e Supervisão só recebem o documento próprio para consulta, nunca o documento de origem.

const refFoto=v=>typeof v==='string'&&/^foto_romaneio_[a-zA-Z0-9_-]{1,120}_foto$/.test(v);
function comFotos(lista,origem){
 if(lista.length!==origem.length)throw Error();
 return lista.map((r,i)=>{
  const bruto=origem[i],chave='foto_romaneio_'+bruto.id+'_foto';
  return {...r,anexo:bruto.id!=null&&refFoto(chave)&&bruto.fotoRomaneio==='controle-photo:'+chave?chave:null};
 });
}
function kpis(v){
 ['kpiTotal','kpiEmpresas','kpiMateriais','kpiConcluidos'].forEach((id,i)=>{
  const el=globalThis.document?.getElementById?.(id);
  if(el)el.textContent=v?.[i]?.toLocaleString('pt-BR',{maximumFractionDigits:6})??'—';
 });
}
export function verRegistros(){return lerEngenharia(true)}
export function indicadoresEngenharia(){return lerEngenharia(false)}
async function lerEngenharia(abrir){
 const s=atual(),ok=()=>s&&atual()===s&&s.area==='obra'&&!!s.obra&&
   (s.role==='engenharia'||(s.role==='admin'&&s.supervisao===true&&!s.geral));
 if(!ok())throw Error();
 if(!abrir)kpis();
 const snap=await ler('obras',s.obra,'painel','romaneios');
 const x=snap.data();
 if(!ok()||!Array.isArray(x?.registros)||x.versao!==1||!x.quando?.toMillis?.())throw Error();
 const {romaneios}=globalThis.Operacao.montar({dados:{registros:x.registros}},true);
 if(romaneios.length!==x.registros.length)throw Error();
 const totais=[romaneios.reduce((n,r)=>n+(r.quantidade??0),0),new Set(romaneios.map(r=>r.empresa).filter(Boolean)).size,
   new Set(romaneios.map(r=>r.material).filter(Boolean)).size,romaneios.filter(r=>r.status==='Concluído').length];
 kpis(totais);
 // O mesmo documento alimenta os gráficos e a consulta, sem preencher o editor.
 window.app?.resumoConsulta?.(romaneios,x.quando.toMillis());
 if(!abrir)return;
 const permitidas=new Set();
 romaneios.forEach((r,i)=>{
  const a=x.registros[i].anexo;
  if(refFoto(a)){r.anexo=a;permitidas.add(a)}
  else if(a===null)r.anexo=null;
 });
 const verFoto=async chave=>{
  if(!ok()||!permitidas.has(chave))throw Error();
  const item=s.obra==='vila-emma'?await ler('controle',chave):await ler('obras',s.obra,'controle',chave);
  const foto=item.data()?.foto;
  if(!ok()||typeof foto!=='string'||foto.length>950000||!/^data:image\/(?:png|jpeg|webp);base64,[a-zA-Z0-9+/]+={0,2}$/.test(foto))throw Error();
  return foto;
 };
 window.ConsultaObra.abrir({nome:s.obraNome,romaneios,totais,horaResumo:x.quando.toMillis()},ok,true,verFoto);
}
export async function atualizarRegistros(s){
 const ok=()=>s===atual()&&!!s?.obra&&!s.supervisao&&['admin','almoxarife'].includes(s.role);
 if(!ok())throw Error();
 await runTransaction(db,async tx=>{
   const destino=s.obra==='vila-emma'?doc(db,'controle','dados'):doc(db,'obras',s.obra,'controle','dados');
   const dados=(await tx.get(destino)).data();
   if(!ok()||!Array.isArray(dados?.registros))throw Error();
   const {romaneios}=globalThis.Operacao.montar({dados},true);
   tx.set(doc(db,'obras',s.obra,'painel','romaneios'),{versao:1,quando:serverTimestamp(),registros:comFotos(romaneios,dados.registros)});
 });
}
