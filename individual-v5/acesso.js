import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-app.js';
import { initializeAuth, inMemoryPersistence, signInWithEmailAndPassword, signOut,
  EmailAuthProvider, reauthenticateWithCredential, onAuthStateChanged
} from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js';
import { getFirestore, doc, getDocFromServer, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js';
import publicConfig from './firebase-publico.js';

// Falhar de forma fechada em contexto inseguro. O loopback é um contexto seguro no navegador.
if (window.isSecureContext === false) throw new Error('Acesso indisponível nesta origem.');
if (!publicConfig?.apiKey || !publicConfig?.projectId || !publicConfig?.appId) {
  throw new Error('Acesso bloqueado. Configure um projeto isolado de homologação.');
}
export const app = initializeApp(publicConfig);
const auth = initializeAuth(app, { persistence: inMemoryPersistence });
const db = getFirestore(app);
const perfisObra = new Set(['admin','almoxarife','engenharia','go']);
const limite = 30 * 60 * 1000;
const duracaoMaxima = 12 * 60 * 60 * 1000;
let inicio = 0;
let tentativa = 0;
let confirmando = false;
let pararObra;
const codigoValido = k => typeof k==='string' && /^[a-z][a-z0-9-]{1,43}$/.test(k) && !['constructor','prototype'].includes(k);
function cargo(p,id) {
  if (!p || p.ativo!==true || !codigoValido(id)) return null;
  if (p.geral===true) return 'admin';
  const papel=Object.hasOwn(p.obras||{},id) && p.obras[id];
  // A sessão operacional não modifica o vínculo persistido nem concede gerência geral.
  if(papel==='supervisor' && supervisor(p))return 'admin';
  return perfisObra.has(papel) ? papel : null;
}
function supervisor(p) {
  const papeis=Object.values(p?.obras||{});
  return p?.geral!==true && p?.controladoria!==true && papeis.length>0 && papeis.length<=40 &&
    papeis.every(c=>c==='supervisor') && Object.keys(p.obras).every(codigoValido);
}
function vinculos(p){return Object.keys(p?.obras||{}).filter(id=>cargo(p,id));}

// No seletor e no painel, o vínculo é o conjunto de pares obra/cargo.
// A ordem das chaves de um mapa não indica uma mudança de permissão.
function mesmosVinculos(a,b) {
  const x=a??{},y=b??{};
  if(typeof x!=='object'||typeof y!=='object'||Array.isArray(x)||Array.isArray(y))return false;
  const ids=Object.keys(x);
  return ids.length===Object.keys(y).length &&
    ids.every(id=>Object.hasOwn(y,id)&&typeof x[id]==='string'&&x[id]===y[id]);
}
let encerrando=null;
let sessao = null, ocupado = false, pararPerfil, pararConta, timer, ultimaAtividade;

function permite(area, perfil) {
  if (perfil?.ativo !== true) return false;
  if (area === 'controladoria') return perfil.controladoria === true;
  if (Object.values(perfil.obras||{}).includes('supervisor')) return area==='obra' && supervisor(perfil);
  return area === 'obra' && (perfil.geral===true || vinculos(perfil).length>0);
}
export function atual() {
  verificarTempo();
  return sessao;
}

// Levar ao próximo carregamento só o motivo da saída, sem dados da conta.
function revogar(motivo='acesso') {
  if (!sessao) return;
  try { window.sessionStorage?.setItem('motivo-saida-obra',motivo); } catch {}
  if (document.body) document.body.hidden = true;
  void sair().catch(() => {});
  location.reload();
}
function verificarTempo() {
  const agora = Date.now();
  if (sessao && (agora - ultimaAtividade >= limite || agora - inicio >= duracaoMaxima
      || agora < ultimaAtividade || agora < inicio)) revogar('tempo');
}
function atividade(event) {
  verificarTempo();
  if (sessao && event.isTrusted) ultimaAtividade = Date.now();
}
for (const tipo of ['keydown','pointerdown','touchstart','wheel']) {
  window.addEventListener(tipo, atividade, {passive: true, capture: true});
}
document.addEventListener('visibilitychange', verificarTempo);
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    if (document.body) document.body.hidden = true;
    location.reload();
  }
  else verificarTempo();
});

export async function sair() {
  tentativa++;
  sessao = null;
  clearInterval(timer);
  pararObra?.(); pararObra=undefined;
  pararConta?.();
  pararPerfil?.();
  pararConta = pararPerfil = undefined;
  if(encerrando)return encerrando;
  encerrando=signOut(auth);
  try { await encerrando; } finally { encerrando=null; }
}

export async function entrar(area, email, senha) {
  if (ocupado || sessao || !email.trim() || !senha) throw new Error('Acesso indisponível');
  if (!['obra','controladoria'].includes(area)) throw new Error('Área inválida');
  const sequencia = ++tentativa;
  ocupado = true;
  try {
    if(encerrando)await encerrando;
    if(sequencia!==tentativa)throw Error();
    const { user } = await signInWithEmailAndPassword(auth, email.trim(), senha);
    if(sequencia!==tentativa)throw Error();
    if(user.emailVerified!==true)throw Object.assign(Error(),{pedido:'verificar'});
    const ref = doc(db, 'acessos', user.uid);
    // Repetir apenas leituras interrompidas, nunca senha, decisões ou registros.
    const lerConfirmado=async caminho=>{
      const valido=()=>sequencia===tentativa && auth.currentUser?.uid===user.uid;
      if(!valido())throw Error();
      try{return await getDocFromServer(caminho)}
      catch(e){
        if(!valido()||!['unavailable','deadline-exceeded'].includes(e?.code))throw e;
        await new Promise(resolve=>setTimeout(resolve,350));
        if(!valido())throw Error();
        return getDocFromServer(caminho);
      }
    };
    let snap = await lerConfirmado(ref);
    if(area==='obra'&&window.areaLogin==='painel'&&(!snap.exists()||!(snap.data().geral===true||supervisor(snap.data()))))throw Object.assign(Error(),{pedido:'equipe'});
    if(!snap.exists() && area==='obra' && window.gestaoObras && sequencia===tentativa) {
      const resultado=await window.gestaoObras.solicitarCadastro(user);
      if(['pendente','recusada','cancelada'].includes(resultado))throw Object.assign(Error(),{pedido:resultado});
      snap=await lerConfirmado(ref);
    }
    const perfil = snap.exists() && snap.data();
    if(!perfil?.email || perfil.email!==user.email)throw new Error('Identidade indisponível');
    if (sequencia !== tentativa || !permite(area, perfil) || auth.currentUser?.uid !== user.uid) throw new Error();
    const geral = area==='obra' && perfil.geral===true;
    const supervisao = area==='obra' && supervisor(perfil);
    const produto = window.areaLogin==='obra';
    const lista = supervisao ? Object.keys(perfil.obras) : vinculos(perfil);
    const papelIgual = (p,v) => p?.email===user.email && permite(area,p) && (area!=='obra' ||
      ((p.geral===true)===geral && supervisor(p)===supervisao && (v ? cargo(p,v)===cargo(perfil,v) :
       mesmosVinculos(p.obras,perfil.obras))));
    const role = area==='obra' ? (geral?'geral':supervisao?'supervisor':'escolha') : 'controladoria';
    const nome = typeof perfil.nome === 'string' ? perfil.nome.trim().slice(0,80) : '';
    sessao = Object.freeze({ uid:user.uid, username:user.uid, nome:nome || 'Usuário', role, area, geral, obra:null });
    inicio = ultimaAtividade = Date.now();
    timer = setInterval(verificarTempo, 15000);
    const retirar = () => { if (sequencia === tentativa) revogar('validacao'); };
    pararConta = onAuthStateChanged(auth, u => {
      if (sequencia !== tentativa) return;
      if (u?.uid !== user.uid || !u.emailVerified) revogar('conta');
    }, retirar);
    pararPerfil = onSnapshot(ref, s => {
      if (sequencia !== tentativa || s.metadata?.fromCache) return;
      const p = s.exists() && s.data();
      if (!papelIgual(p,sessao?.obra)) revogar('perfil');
    }, retirar);
    if (area==='obra') {
      const id= !geral && !supervisao && lista.length===1 ? lista[0] :
        await window.gestaoObras.escolher(sessao,lista,()=>sequencia===tentativa && !!atual());
      const papel=cargo(perfil,id);
      if((supervisao&&!produto)||!papel || sequencia!==tentativa || !atual()) throw new Error();
      const local=doc(db,'obras',id);
      const [site,conta]=await Promise.all([lerConfirmado(local),lerConfirmado(ref)]);
      if(sequencia!==tentativa || !atual() || !site.exists() || site.data()?.ativo!==true ||
         !conta.exists() || !papelIgual(conta.data(),id)) throw new Error();
      sessao=Object.freeze({...sessao,supervisao,obra:id,obraNome:String(site.data().nome||id).slice(0,80),role:papel,varias:lista.length>1});
      pararObra=onSnapshot(local,s=>{
        if(sequencia===tentativa && !s.metadata?.fromCache && (!s.exists() || s.data()?.ativo!==true)) revogar('obra');
      },retirar);
      await window.gestaoObras?.registrar?.(sessao,'entrada');
      if(sequencia!==tentativa || !atual())throw new Error();
    }
    return sessao;
  } catch (e) {
    await sair().catch(() => {});
    const pedido=e?.pedido||(['unavailable','deadline-exceeded','auth/network-request-failed'].includes(e?.code)?'rede':undefined);
    throw Object.assign(new Error('Não foi possível autorizar este acesso.'),{pedido,code:e?.code==='auth/too-many-requests'?e.code:undefined});
  } finally { ocupado = false; }
}

export async function confirmarAdmin(senha) {
  const u = auth.currentUser;
  const ativa = atual();
  const versao = tentativa;
  if (confirmando || (!ativa || !['admin','geral'].includes(ativa.role)) || !u?.email || !senha || u.uid !== sessao.uid) return false;
  try {
    confirmando = true;
    await reauthenticateWithCredential(u, EmailAuthProvider.credential(u.email, senha));
    const p = (await getDocFromServer(doc(db,'acessos',u.uid))).data();
    if (versao !== tentativa || atual() !== ativa) return false;
    if (!u.emailVerified || p?.ativo !== true || p.email!==u.email || (!ativa.geral&&(p.geral===true||!!ativa.supervisao!==supervisor(p))) || (ativa.geral ? p.geral!==true : cargo(p,ativa.obra)!=='admin') || auth.currentUser?.uid !== u.uid) {
      revogar();
      return false;
    }
    return true;
  } catch { return false; }
  finally { confirmando = false; }
}
