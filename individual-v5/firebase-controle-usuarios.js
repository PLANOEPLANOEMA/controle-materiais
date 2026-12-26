import { app, atual, confirmarAdmin } from "./acesso.js?v=33";

import {
  serverTimestamp, getDocFromServer, getFirestore, doc, setDoc, getDoc, onSnapshot, deleteDoc, runTransaction
} from "https://www.gstatic.com/firebasejs/10.12.4/firebase-firestore.js";

const db = getFirestore(app);
// Sempre resolver a referência depois da autenticação e da escolha da obra.
function refObra(tipo,id) {
  const s=atual();
  if(!s || s.area!=='obra' || !s.obra || !['controle','controle_fotos','modelos','pedidos','retiradas'].includes(tipo)
     || typeof id!=='string' || !id || id.includes('/')) throw new Error('Obra ou documento indisponível');
  if(tipo==='controle' && s.obra==='vila-emma')return doc(db,'controle',id);
  return doc(db,'obras',s.obra,tipo,id);
}

function exigirEditorRomaneios() {
  const s=atual();
  if(!s?.obra || s.area!=='obra' || s.supervisao || !['admin','almoxarife'].includes(s.role))throw Error('Romaneios em modo de consulta.');
  return s;
}
export async function modeloRomaneios() {
  exigirEditorRomaneios();
  const s = await getDocFromServer(refObra('modelos','romaneios'));
  return s.exists() ? s.data().registros : null;
}

// Documentos para empréstimos, materiais da obra e rastreabilidade
const REF_EMPRESTIMOS = () => refObra( "controle", "dados");
const REF_MATERIAIS = () => refObra( "controle", "materiais");
const REF_MOVIMENTACOES = () => refObra( "controle", "movimentacoes");
const REF_SALDO_NF = () => refObra( "controle", "saldo_nf");
const REF_GRUPOS_MATERIAIS = () => refObra( "controle", "grupos_materiais");
const REF_KITS_MATERIAIS = () => refObra( "controle", "kits_materiais");
const REF_ENTREGAS_MATERIAIS = () => refObra( "controle", "entregas_materiais");
const REF_EQUIPAMENTOS_LOCACAO = () => refObra( "controle", "equipamentos_locacao");

// ── EMPRÉSTIMOS ──
export async function salvarNaNuvem(registros) {
  const sessao=exigirEditorRomaneios();
  const lista = Array.isArray(registros) ? registros : [];
  const prontas = await Promise.all(lista.map(async (registro) => {
    const foto = registro?.fotoRomaneio;
    const referencia = typeof foto === 'string' && foto.startsWith('data:image/')
      ? await prepararFotoSemBloquear(foto, `romaneio_${registro.id}_foto`)
      : foto || null;
    return { ...registro, fotoRomaneio: referencia };
  }));
  if(atual()!==sessao)throw Error();
  await setDoc(REF_EMPRESTIMOS(), { registros: prontas, updatedAt: Date.now() }, { merge: true });
  try{await window.gestaoObras.atualizarRegistros(sessao)}
  catch{if(atual()===sessao)window.app?.mostrarAlerta?.('Romaneio salvo. Atualize o Painel Geral para sincronizar a consulta da Engenharia e da Supervisão.','warning')}
  return prontas;
}

export async function carregarDaNuvem() {
  exigirEditorRomaneios();
  const snap = await getDoc(REF_EMPRESTIMOS());
  return snap.exists() ? (snap.data().registros ?? null) : null;
}

export function escutarMudancas(callback) {
  exigirEditorRomaneios();
  return onSnapshot(REF_EMPRESTIMOS(), (snap) => {
    if (!snap.exists()) return;
    callback(snap.data().registros ?? []);
  });
}

// ── MATERIAIS DA OBRA ──
async function salvarFotoNoFirestore(foto, materialId) {
  const id = String(materialId || 'sem-id');
  const idSeguro = id.replace(/[^a-zA-Z0-9_-]/g, '_') || 'sem-id';
  const fotoDocId = `foto_${idSeguro}`;
  if(fotoDocId.startsWith("foto_romaneio_"))exigirEditorRomaneios();
  // Um documento na coleção existente `controle` evita Storage pago e o limite
  // de 1 MiB do documento principal. A interface limita cada foto a 350 KB.
  await setDoc(refObra( "controle", fotoDocId), {
    foto,
    materialId: id,
    updatedAt: Date.now()
  }, { merge: true });
  return `controle-photo:${fotoDocId}`;
}

async function resolverFoto(foto) {
  if (!foto || typeof foto !== 'string') return foto || null;
  const prefix = foto.startsWith('controle-photo:') ? 'controle-photo:' : (foto.startsWith('mov-photo:') ? 'mov-photo:' : (foto.startsWith('firestore-photo:') ? 'firestore-photo:' : null));
  if (!prefix) return foto;
  const id = foto.slice(prefix.length);
  try {
    if (prefix === 'controle-photo:') {
      const snap = await getDoc(refObra( "controle", id));
      return snap.exists() ? (snap.data().foto || null) : null;
    }
    if (prefix === 'mov-photo:') {
      const snap = await getDoc(REF_MOVIMENTACOES());
      return snap.exists() ? (snap.data().fotos?.[id] || null) : null;
    }
    const snap = await getDoc(refObra( "controle_fotos", id));
    return snap.exists() ? (snap.data().foto || null) : null;
  } catch (error) {
    console.warn('Não foi possível carregar a foto compartilhada:', error);
    return null;
  }
}

async function fotoParaNuvem(foto, materialId) {
  if (!foto || typeof foto !== 'string' || !foto.startsWith('data:image/')) return foto || null;
  // Caminho direto no Firestore: o Storage do projeto exige upgrade para Blaze.
  return await salvarFotoNoFirestore(foto, materialId);
}

// As imagens e os materiais são gravados na coleção `controle` existente.
// O caminho compartilhado evita o Storage, que exige plano Blaze neste projeto.
const REF_MATERIAIS_COMPAT = () => refObra( "controle", "movimentacoes");

function comPrazo(promise, ms = 60000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Operação de foto excedeu o tempo limite')), ms);
    promise.then(
      value => { clearTimeout(timer); resolve(value); },
      error => { clearTimeout(timer); reject(error); }
    );
  });
}

async function prepararFotoSemBloquear(foto, materialId) {
  if (!foto || typeof foto !== 'string') return null;
  if (!foto.startsWith('data:image/')) return foto;
  try {
    return await comPrazo(fotoParaNuvem(foto, materialId));
  } catch (error) {
    console.error('Foto não foi sincronizada no Firebase; o material não será marcado como sincronizado:', error);
    throw error;
  }
}

export async function salvarMateriaisNaNuvem(materiais) {
  const u=atual();
  if(!u?.obra||!['admin','almoxarife'].includes(u.role)||!Array.isArray(materiais))throw Error('Dados inválidos.');
  const lista = Array.isArray(materiais) ? materiais : [];
  // Cada foto é tratada separadamente. Uma foto problemática nunca cancela o cadastro.
  const materiaisParaNuvem = await Promise.all(lista.map(async (material) => {
    const fotoOriginal = material?.foto || null;
    const foto = await prepararFotoSemBloquear(fotoOriginal, material?.id);
    return { ...material, foto: foto || (fotoOriginal?.startsWith('data:image/') ? null : fotoOriginal) };
  }));
  const agora = Date.now();
  if(atual()!==u)throw Error('Sessão encerrada.');
  const a=REF_MATERIAIS(),b=REF_MATERIAIS_COMPAT();
  await runTransaction(db,async tx=>{
    const anterior=await tx.get(a),copia=await tx.get(b);
    const x=anterior.data()||{},y=copia.data()||{};
    const ms=Array.isArray(y.materiais)&&(!Array.isArray(x.materiais)||Number(y.materiaisUpdatedAt)>Number(x.updatedAt||0))?y.materiais:x.materiais||[];
    const igual=l=>JSON.stringify(l.map(x=>[x.codigo,x.saldo,x.validade,x.fabricacao,x.recebimento,x.local,x.custo,!!x.pendente,!!x.regularizado]));
    for(const m of ms) {
      const novo=lista.find(a=>a.id===m.id);
      if(m.lotes&&(!novo?m.quantidade>0:!novo.lotes||igual(novo.lotes)!==igual(m.lotes)))throw Error('Recarregue os lotes.');
      if(novo?.lotes&&Number(novo.quantidade)!==Number(m.quantidade))throw Error('O saldo mudou. Recarregue o estoque.');
    }
    for(const m of lista)if(m.lotes)globalThis.Lotes.conferir(m);
    if(atual()!==u)throw Error('Sessão encerrada.');
    const versao=Math.max(agora,Number(anterior.data()?.updatedAt||0)+1,Number(copia.data()?.materiaisUpdatedAt||0)+1);
    tx.set(a,{materiais:materiaisParaNuvem,updatedAt:versao},{merge:true});
    tx.set(b,{materiais:materiaisParaNuvem,materiaisUpdatedAt:versao},{merge:true});
  });
  // Use URLs/identificadores remotos também no cache local para reduzir espaço e
  // garantir que celular e computador apontem para a mesma foto persistida.
  return materiaisParaNuvem;
}

async function lerMateriaisDoSnapshot(snap, compat = false) {
  if (!snap.exists()) return null;
  const dados = snap.data() || {};
  const materiais = dados.materiais;
  if (!Array.isArray(materiais)) return null;
  const resolvidos = await Promise.all(materiais.map(async (material) => ({ ...material, foto: await resolverFoto(material?.foto) })));
  return { materiais: resolvidos, atualizadoEm: Number(compat ? dados.materiaisUpdatedAt : dados.updatedAt) || 0 };
}

export async function carregarMateriaisDaNuvem() {
  const [principal, compat] = await Promise.all([
    getDoc(REF_MATERIAIS()).then(s => lerMateriaisDoSnapshot(s, false)).catch(() => null),
    getDoc(REF_MATERIAIS_COMPAT()).then(s => lerMateriaisDoSnapshot(s, true)).catch(() => null)
  ]);
  const escolhido = (compat && (!principal || compat.atualizadoEm > principal.atualizadoEm)) ? compat : principal;
  return escolhido ? escolhido.materiais : null;
}

export function escutarMudancasMateriais(callback) {
  const dono=atual();
  let seqA=0,seqB=0;
  let principal = null;
  let compat = null;
  const emitir = async () => {
    const escolhido = (compat && (!principal || compat.atualizadoEm > principal.atualizadoEm)) ? compat : principal;
    if (escolhido && atual()===dono) callback(escolhido.materiais);
  };
  const unsubPrincipal = onSnapshot(REF_MATERIAIS(), async (snap) => {
    const seq=++seqA,valor=await lerMateriaisDoSnapshot(snap,false);if(seq!==seqA)return;principal=valor;
    await emitir();
  }, error => console.warn('Sincronização principal de materiais indisponível:', error));
  const unsubCompat = onSnapshot(REF_MATERIAIS_COMPAT(), async (snap) => {
    const seq=++seqB,valor=await lerMateriaisDoSnapshot(snap,true);if(seq!==seqB)return;compat=valor;
    await emitir();
  }, error => console.warn('Sincronização compatível de materiais indisponível:', error));
  return () => { unsubPrincipal(); unsubCompat(); };
}

// ── RASTREABILIDADE / MOVIMENTAÇÕES ──
export async function salvarMovimentacoesNaNuvem(movimentacoes) {
  const recebidas = Array.isArray(movimentacoes) ? movimentacoes : [];
  return await runTransaction(db, async tx => {
    const snap = await tx.get(REF_MOVIMENTACOES());
    const anteriores = snap.exists() && Array.isArray(snap.data().movimentacoes) ? snap.data().movimentacoes : [];
    const kitsPorId = new Map(anteriores.filter(m => m?.origem === 'baixa_kit'||m?.origem==='recebimento'||(m?.plano&&m?.origem==='baixa_estoque')).map(m => [String(m.id), m]));
    // Baixas de kit são imutáveis nesta rota legada de arrays completos: snapshots antigos
    // não podem apagar componentes ou reescrever o conteúdo auditável de uma baixa.
    const normalizadas = recebidas.map(m => kitsPorId.get(String(m?.id)) || m);
    const idsRecebidos = new Set(normalizadas.map(m => String(m?.id)));
    const kitsPreservados = [...kitsPorId.entries()].filter(([id]) => !idsRecebidos.has(id)).map(([, m]) => m);
    const finais = [...normalizadas, ...kitsPreservados];
    tx.set(REF_MOVIMENTACOES(), { movimentacoes: finais, updatedAt: Date.now() }, { merge: true });
    return finais;
  });
}

export async function carregarMovimentacoesDaNuvem() {
  const snap = await getDoc(REF_MOVIMENTACOES());
  return snap.exists() ? (snap.data().movimentacoes ?? null) : null;
}

export function escutarMudancasMovimentacoes(callback) {
  return onSnapshot(REF_MOVIMENTACOES(), (snap) => {
    if (!snap.exists()) return;
    callback(snap.data().movimentacoes ?? []);
  });
}

// ── GRUPOS DE MATERIAIS ──
export async function salvarGruposMateriaisNaNuvem(grupos) {
  await setDoc(REF_GRUPOS_MATERIAIS(), { grupos: Array.isArray(grupos) ? grupos : [], updatedAt: Date.now() }, { merge: true });
}

export async function carregarGruposMateriaisDaNuvem() {
  const snap = await getDoc(REF_GRUPOS_MATERIAIS());
  return snap.exists() ? (snap.data().grupos ?? null) : null;
}

export function escutarMudancasGruposMateriais(callback) {
  return onSnapshot(REF_GRUPOS_MATERIAIS(), (snap) => {
    if (!snap.exists()) return;
    callback(snap.data().grupos ?? []);
  }, (error) => console.warn('Sincronização de grupos de materiais indisponível:', error));
}

// ── KITS DE MATERIAIS ──
export async function carregarKitsMateriaisDaNuvem() {
  const snap = await getDoc(REF_KITS_MATERIAIS());
  return snap.exists() ? (snap.data().kits ?? null) : null;
}

export function escutarMudancasKitsMateriais(callback) {
  return onSnapshot(REF_KITS_MATERIAIS(), snap => {
    callback(snap.exists() && Array.isArray(snap.data().kits) ? snap.data().kits : []);
  }, error => console.warn('Sincronização dos kits de materiais indisponível:', error));
}

export async function salvarKitMateriaisNaNuvem(kit) {
  if (!kit?.id) throw new Error('Kit sem identificador.');
  return await runTransaction(db, async tx => {
    const snap = await tx.get(REF_KITS_MATERIAIS());
    const atual = snap.exists() && Array.isArray(snap.data().kits) ? snap.data().kits : [];
    const indice = atual.findIndex(item => String(item.id) === String(kit.id));
    const kits = atual.slice();
    if (indice < 0) kits.push(kit); else kits[indice] = kit;
    tx.set(REF_KITS_MATERIAIS(), { kits, updatedAt: Date.now() }, { merge: true });
    return kits;
  });
}

export async function excluirKitMateriaisNaNuvem(kitId) {
  return await runTransaction(db, async tx => {
    const snap = await tx.get(REF_KITS_MATERIAIS());
    const atual = snap.exists() && Array.isArray(snap.data().kits) ? snap.data().kits : [];
    const kits = atual.filter(item => String(item.id) !== String(kitId));
    tx.set(REF_KITS_MATERIAIS(), { kits, updatedAt: Date.now() }, { merge: true });
    return kits;
  });
}

function erroValidacaoKit(mensagem) { const erro = new Error(mensagem); erro.code = 'kit/validation'; return erro; }

export async function registrarBaixaKitNaNuvem(payload) {
  const operador = atual();
  if (!operador || !['admin','almoxarife'].includes(operador.role)) throw erroValidacaoKit('Sem permissão para baixar kits.');
  payload = { ...payload, lancadoPor: operador.uid };
  const id = String(payload?.id || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  const kitId = String(payload?.kitId || '');
  const quantidadeKits = Number(payload?.quantidadeKits);
  if (!id || !kitId || !Number.isInteger(quantidadeKits) || quantidadeKits < 1) throw erroValidacaoKit('Dados inválidos para a baixa do kit.');
  const reciboRef = refObra( 'controle', `baixa_kit_${id}`);
  const dataHora = String(payload?.dataHora || new Date().toISOString());
  const data = String(payload?.data || dataHora.slice(0, 10));
  const dataTeste = new Date(`${data}T00:00:00.000Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data) || Number.isNaN(dataTeste.getTime()) || dataTeste.toISOString().slice(0, 10) !== data) throw erroValidacaoKit('Informe uma data válida para a baixa.');
  const fingerprintBase = [kitId, String(payload?.kitUpdatedAt || ''), quantidadeKits, String(payload?.responsavel || '').trim(), String(payload?.funcao || '').trim(), String(payload?.setor || '').trim(), String(payload?.motivo || '').trim(), String(payload?.observacoes || '').trim(), String(payload?.lancadoPor || 'sistema')];
  const fingerprint = JSON.stringify(payload?.data ? [...fingerprintBase, data, dataHora] : [...fingerprintBase, dataHora])+(payload.planos?'|'+JSON.stringify(payload.planos):'');
  return await runTransaction(db, async tx => {
    if (atual() !== operador) throw erroValidacaoKit('Sessão encerrada.');
    const [reciboSnap, kitsSnap, materiaisSnap, movimentacoesSnap] = await Promise.all([
      tx.get(reciboRef), tx.get(REF_KITS_MATERIAIS()), tx.get(REF_MATERIAIS()), tx.get(REF_MOVIMENTACOES())
    ]);
    const dadosMateriais = materiaisSnap.exists() ? (materiaisSnap.data() || {}) : {};
    const dadosCompat = movimentacoesSnap.exists() ? (movimentacoesSnap.data() || {}) : {};
    const materiaisPrincipal = Array.isArray(dadosMateriais.materiais) ? dadosMateriais.materiais : null;
    const materiaisCompat = Array.isArray(dadosCompat.materiais) ? dadosCompat.materiais : null;
    const updatedPrincipal = Number(dadosMateriais.updatedAt) || 0;
    const updatedCompat = Number(dadosCompat.materiaisUpdatedAt) || 0;
    const materiaisAtuais = materiaisCompat && (!materiaisPrincipal || updatedCompat > updatedPrincipal)
      ? materiaisCompat : (materiaisPrincipal || materiaisCompat || []);
    const movimentacoesAtuais = Array.isArray(dadosCompat.movimentacoes) ? dadosCompat.movimentacoes : [];
    if (reciboSnap.exists()) {
      const reciboExistente = reciboSnap.data() || {};
      if (reciboExistente.estornadoEm != null) throw erroValidacaoKit('Essa operação já foi estornada e não pode ser reenviada.');
      if (reciboExistente.fingerprint && reciboExistente.fingerprint !== fingerprint) throw erroValidacaoKit('Esta chave de operação já foi usada com dados diferentes. Não foi realizada nova baixa.');
      return { materiais: materiaisAtuais, movimentacoes: movimentacoesAtuais, recibo: reciboExistente, duplicada: true };
    }
    const kits = kitsSnap.exists() && Array.isArray(kitsSnap.data().kits) ? kitsSnap.data().kits : [];
    const kit = kits.find(item => String(item.id) === kitId);
    if (!kit) throw erroValidacaoKit('Este kit não está sincronizado na nuvem. Atualize a tela e tente novamente.');
    if (!kit.updatedAt || !payload?.kitUpdatedAt || String(kit.updatedAt) !== String(payload.kitUpdatedAt)) throw erroValidacaoKit('A composição do kit foi alterada ou está sem versão. Atualize a prévia antes de dar baixa.')
    if (!Array.isArray(kit.itens) || !kit.itens.length) throw erroValidacaoKit('O kit não possui materiais cadastrados.');
    const necessidades = new Map();
    for (const item of kit.itens) {
      const materialId = String(item?.materialId ?? '');
      const porKit = Number(item?.quantidade);
      if (!materialId || !Number.isInteger(porKit) || porKit < 1) throw erroValidacaoKit('A composição do kit contém uma linha inválida.');
      const anterior = necessidades.get(materialId);
      necessidades.set(materialId, { materialId: item.materialId, quantidadePorKit: (anterior?.quantidadePorKit || 0) + porKit });
    }
    const atualizados = new Map();
    const lancamentos = [];
    for (const [key, necessidade] of necessidades) {
      const indice = materiaisAtuais.findIndex(m => String(m.id) === key);
      if (indice < 0) throw erroValidacaoKit(`O material ${key} do kit não existe mais no estoque.`);
      const material = materiaisAtuais[indice];
      const total = necessidade.quantidadePorKit * quantidadeKits;
      const saldo = Number(material.quantidade) || 0;
      if (saldo < total) throw erroValidacaoKit(`Saldo insuficiente para ${material.nome}: precisa de ${total}, há ${saldo}. Nenhum item foi baixado.`);
      const plano=payload.planos?.find(x=>String(x.id)===key)?.plano;
      const troca=material.lotes||plano?globalThis.Lotes.aplicar(material,total,plano):{};
      atualizados.set(key, { ...material,...troca, quantidade: saldo - total, dataAtualizacao: dataHora });
      lancamentos.push({ material,plano, quantidadePorKit: necessidade.quantidadePorKit, quantidadeTotal: total });
    }
    const materiaisNovos = materiaisAtuais.map(material => atualizados.get(String(material.id)) || material);
    const kitNome = String(kit.nome || 'Kit de materiais');
    const responsavel = String(payload?.responsavel || '').trim();
    const motivo = String(payload?.motivo || '').trim();
    if (!responsavel || !motivo) throw erroValidacaoKit('Informe o responsável e o motivo da baixa.');
    const novasMovimentacoes = lancamentos.map((linha, indice) => ({
      id: `kitmov_${id}_${String(linha.material.id).replace(/[^a-zA-Z0-9_-]/g, '_')}`,
      tipo: 'saida',
      origem: 'baixa_kit',...(linha.plano?{plano:linha.plano}:{}),
      idBaixaKit: id,
      kitId,
      kitNome,
      quantidadeKits,
      quantidadePorKit: linha.quantidadePorKit,
      materialId: linha.material.id,
      materialNome: linha.material.nome,
      quantidade: linha.quantidadeTotal,
      data,
      responsavel,
      funcao: String(payload?.funcao || '').trim(),
      setor: String(payload?.setor || '').trim(),
      motivo,
      observacoes: [String(payload?.observacoes || '').trim(), `Baixa de ${quantidadeKits} ${quantidadeKits === 1 ? 'kit' : 'kits'}: ${kitNome}`].filter(Boolean).join(' • '),
      dataHora,
      lancadoPor: String(payload?.lancadoPor || 'sistema')
    }));
    const movimentacoesNovas = [...novasMovimentacoes, ...movimentacoesAtuais];
    const atualizadoEm = Date.now();
    if (atual() !== operador) throw erroValidacaoKit('Sessão encerrada.');
    const recibo = { criadoPor: operador.uid, id, kitId, kitNome, quantidadeKits, responsavel, data, dataHora, fingerprint, itens: novasMovimentacoes.map(m => ({...(m.plano?{plano:m.plano}:{}), materialId: m.materialId, materialNome: m.materialNome, quantidade: m.quantidade })) };
    tx.set(REF_MATERIAIS(), { materiais: materiaisNovos, updatedAt: atualizadoEm }, { merge: true });
    tx.set(REF_MOVIMENTACOES(), { materiais: materiaisNovos, materiaisUpdatedAt: atualizadoEm, movimentacoes: movimentacoesNovas, updatedAt: atualizadoEm }, { merge: true });
    tx.set(reciboRef, recibo);
    return { materiais: materiaisNovos, movimentacoes: movimentacoesNovas, recibo, duplicada: false };
  });
}


export async function estornarBaixaKitNaNuvem(idBaixaKit) {
  const operador = atual();
  if (operador?.role !== 'admin') throw erroValidacaoKit('O estorno exige um administrador.');
  const id = String(idBaixaKit || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 80);
  if (!id) throw erroValidacaoKit('Identificador da baixa de kit inválido.');
  const reciboRef = refObra( 'controle', `baixa_kit_${id}`);
  return await runTransaction(db, async tx => {
    const [reciboSnap, materiaisSnap, movimentacoesSnap] = await Promise.all([
      tx.get(reciboRef), tx.get(REF_MATERIAIS()), tx.get(REF_MOVIMENTACOES())
    ]);
    if (!reciboSnap.exists()) throw erroValidacaoKit('O comprovante desta baixa não foi encontrado. Nenhuma alteração foi feita.');
    const recibo = reciboSnap.data() || {};
    if (recibo.estornadoEm != null) throw erroValidacaoKit('Esta baixa já foi estornada.');
    if (recibo.id !== id || !Array.isArray(recibo.itens) || !recibo.itens.length)
      throw erroValidacaoKit('Comprovante incompleto. Confira o histórico antes de estornar.');
    const dadosMateriais = materiaisSnap.exists() ? (materiaisSnap.data() || {}) : {};
    const dadosCompat = movimentacoesSnap.exists() ? (movimentacoesSnap.data() || {}) : {};
    const principal = Array.isArray(dadosMateriais.materiais) ? dadosMateriais.materiais : null;
    const compat = Array.isArray(dadosCompat.materiais) ? dadosCompat.materiais : null;
    const materiais = compat && (!principal || (Number(dadosCompat.materiaisUpdatedAt) || 0) > (Number(dadosMateriais.updatedAt) || 0))
      ? compat : (principal || compat || []);
    const movimentos = Array.isArray(dadosCompat.movimentacoes) ? dadosCompat.movimentacoes : [];
    const kitMovs = movimentos.filter(m => m?.origem === 'baixa_kit' && String(m.idBaixaKit) === id);
    if (!kitMovs.length) throw erroValidacaoKit('Os movimentos desta baixa não foram encontrados. Nenhuma alteração foi feita.');
    if (kitMovs.some(m => m.tipo !== 'saida' || !m.materialId || !Number.isInteger(Number(m.quantidade)) || Number(m.quantidade) < 1))
      throw erroValidacaoKit('A baixa contém movimentos inconsistentes. O estorno foi bloqueado para proteger o estoque.');
    const estornos = new Map();
    for (const m of kitMovs) {
      const key = String(m.materialId);
      const anterior = estornos.get(key) || { materialId: m.materialId, quantidade: 0, nome: m.materialNome || key };
      anterior.quantidade += Number(m.quantidade);
      if(m.plano)anterior.plano=m.plano;
      estornos.set(key, anterior);
    }
    const atualizados = new Map();
    const conferidos = new Map();
    for (const item of recibo.itens) {
      const k = String(item.materialId);
      if (!k || !Number.isSafeInteger(item.quantidade) || item.quantidade < 1)
        throw erroValidacaoKit('Comprovante inválido.');
      if(JSON.stringify(item.plano?.map(p=>[p.codigo,p.q]))!==JSON.stringify(estornos.get(k)?.plano?.map(p=>[p.codigo,p.q])))throw erroValidacaoKit('Confira os lotes do recibo.');
      conferidos.set(k, (conferidos.get(k) || 0) + item.quantidade);
    }
    if (conferidos.size !== estornos.size || [...conferidos].some(([k,q]) => estornos.get(k)?.quantidade !== q))
      throw erroValidacaoKit('O comprovante diverge do histórico. Saldo preservado.');
    if (atual() !== operador) throw erroValidacaoKit('Sessão encerrada.');
    const agoraIso = new Date().toISOString();
    for (const [key, item] of estornos) {
      const indice = materiais.findIndex(m => String(m.id) === key);
      if (indice < 0) throw erroValidacaoKit(`O material ${item.nome} não existe mais no estoque. Recrie o material antes de estornar; nenhum dado foi alterado.`);
      const material = materiais[indice];
      let troca={};
      if(material.lotes&&!item.plano){
        // Uma baixa anterior ao controle de lotes não informa de qual lote saiu.
        const lotes=material.lotes.map(l=>({...l})),pend=lotes.find(l=>l.pendente&&!l.codigo);
        if(pend)pend.saldo+=item.quantidade;
        else lotes.push({codigo:'',validade:'',recebimento:'',saldo:item.quantidade,pendente:true,regularizado:true});
        globalThis.Lotes.conferir({lotes,quantidade:Number(material.quantidade)+item.quantidade});
        troca={lotes};
      }else if(material.lotes||item.plano)troca=globalThis.Lotes.aplicar(material,item.quantidade,item.plano,true);
      atualizados.set(key, { ...material,...troca, quantidade: (Number(material.quantidade) || 0) + item.quantidade, dataAtualizacao: agoraIso });
    }
    const materiaisNovos = materiais.map(m => atualizados.get(String(m.id)) || m);
    const movimentacoesNovas = movimentos.filter(m => !(m?.origem === 'baixa_kit' && String(m.idBaixaKit) === id));
    const atualizadoEm = Date.now();
    tx.set(REF_MATERIAIS(), { materiais: materiaisNovos, updatedAt: atualizadoEm }, { merge: true });
    tx.set(REF_MOVIMENTACOES(), { materiais: materiaisNovos, materiaisUpdatedAt: atualizadoEm, movimentacoes: movimentacoesNovas, updatedAt: atualizadoEm }, { merge: true });
    if(atual()!==operador)throw Error("Sessão encerrada.");
    tx.delete(refObra("pedidos",id));
    eventoDeCampo(tx,operador,"estorno",id);
    tx.update(reciboRef, { estornadoEm: serverTimestamp(), estornadoPor: operador.uid });
    return { materiais: materiaisNovos, movimentacoes: movimentacoesNovas, quantidadeMateriaisEstornados: estornos.size, movimentosRemovidos: kitMovs.length, kitNome: recibo.kitNome || kitMovs[0].kitNome || 'kit' };
  });
}

// ── ENTREGAS / EMPRÉSTIMOS DE MATERIAIS ──
export async function salvarEntregasMateriaisNaNuvem(registros) {
  const lista = Array.isArray(registros) ? registros : [];
  const prontas = await Promise.all(lista.map(async (registro) => {
    const id = String(registro?.id || 'sem-id');
    const assinaturaOriginal = registro?.assinatura || null;
    const assinatura = await prepararFotoSemBloquear(assinaturaOriginal, `entrega_${id}_assinatura`);
    const itens = await Promise.all((Array.isArray(registro?.itens) ? registro.itens : []).map(async (item, indice) => {
      const itemId = String(item?.id || indice);
      const imagemOriginal = item?.imagem || null;
      const imagem = await prepararFotoSemBloquear(imagemOriginal, `entrega_${id}_item_${itemId}`);
      return { ...item, imagem };
    }));
    return { ...registro, assinatura, itens };
  }));
  await setDoc(REF_ENTREGAS_MATERIAIS(), { registros: prontas, updatedAt: Date.now() }, { merge: true });
  return prontas;
}

export async function carregarEntregasMateriaisDaNuvem() {
  const snap = await getDoc(REF_ENTREGAS_MATERIAIS());
  return snap.exists() ? (snap.data().registros ?? null) : null;
}

export function escutarMudancasEntregasMateriais(callback) {
  return onSnapshot(REF_ENTREGAS_MATERIAIS(), (snap) => {
    if (!snap.exists()) return;
    const registros = snap.data().registros;
    callback(Array.isArray(registros) ? registros : []);
  }, (error) => console.warn('Sincronização de entregas indisponível:', error));
}

export async function resolverImagemAnexoDaNuvem(imagem) {
  return resolverFoto(imagem);
}

export async function excluirImagemAnexoDaNuvem(imagem) {
  if (typeof imagem !== 'string' || !imagem.startsWith('controle-photo:')) return;
  const id = imagem.slice('controle-photo:'.length);
  if (!id) return;
  if(id.startsWith("foto_romaneio_"))exigirEditorRomaneios();
  await deleteDoc(refObra( "controle", id));
}


// ── EQUIPAMENTOS DE LOCAÇÃO ──
export async function salvarEquipamentosLocacaoNaNuvem(equipamentos) {
  const lista = Array.isArray(equipamentos) ? equipamentos : [];
  const prontas = await Promise.all(lista.map(async (equipamento) => {
    const id = String(equipamento?.id || 'sem-id');
    const fotoId = String(equipamento?.fotoId || `equipamento_${id}_foto`);
    const imagemOriginal = equipamento?.imagem || null;
    const imagem = await prepararFotoSemBloquear(imagemOriginal, fotoId);
    return { ...equipamento, fotoId, imagem: imagem || (imagemOriginal?.startsWith('data:image/') ? null : imagemOriginal) };
  }));
  await setDoc(REF_EQUIPAMENTOS_LOCACAO(), { equipamentos: prontas, updatedAt: Date.now() }, { merge: true });
  return prontas;
}

export async function carregarEquipamentosLocacaoDaNuvem() {
  const snap = await getDoc(REF_EQUIPAMENTOS_LOCACAO());
  return snap.exists() ? (snap.data().equipamentos ?? null) : null;
}

export function escutarMudancasEquipamentosLocacao(callback) {
  return onSnapshot(REF_EQUIPAMENTOS_LOCACAO(), (snap) => {
    const equipamentos = snap.exists() ? snap.data().equipamentos : [];
    callback(Array.isArray(equipamentos) ? equipamentos : []);
  }, (error) => console.warn('Sincronização de equipamentos indisponível:', error));
}

// ── CONTROLE DE SALDO POR NF ──
// A conta que iniciou a operação deve continuar ativa na mesma obra até o fim da transação.
function versaoNF(d={}){
 const ordenar=v=>Array.isArray(v)?v.map(ordenar):v&&typeof v==='object'
   ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,ordenar(v[k])])):v;
 return JSON.stringify(ordenar(['contratos','materiais','aditivos','nfs','arquivados'].map(k=>d[k]??[])));
}
export async function salvarFinanceiro(s,base,mudanca){
 const ref=REF_SALDO_NF(),versao=versaoNF(base);
 if(autorAditivo()!==s)throw Error();
 return runTransaction(db,async tx=>{
   const salvo=(await tx.get(ref)).data()||{},d=salvo.dados||{};
   if(autorAditivo()!==s||versaoNF(d)!==versao)throw Error('Saldo alterado.');
   const dados={...d,...mudanca};
   if(!salvo.dados){dados.nfs??=[];dados.materiais??=[]}
   tx.set(ref,{...salvo,dados,updatedAt:Math.max(Date.now(),Number(salvo.updatedAt||0)+1)});
   return dados;
 });
}
export async function excluirContratoComSenha(s,base,k,senha){
 if(!senha||autorAditivo()!==s)return false;
 const alvo=globalThis.Operacao.financeiro(base).linhas.find(x=>x.k===k);
 if(!alvo)return false;
 const pedido=doc(db,'obras',s.obra,'confirmacoesContrato',s.uid),ref=REF_SALDO_NF();
 const chave=Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('');
 const esperado=versaoNF(base);
 function conferir(snap){
   const salvo=snap.data();
   if(autorAditivo()!==s||!salvo?.dados||versaoNF(salvo.dados)!==esperado)throw Error('Saldo alterado.');
   return salvo;
 }
 await runTransaction(db,async tx=>{
   conferir(await tx.get(ref));
   tx.set(pedido,{chave,alvo:k,indice:alvo.i,legado:alvo.legado,quando:serverTimestamp()});
 });
 // auth_time tem precisão de segundos. Exigir uma autenticação posterior ao pedido.
 await new Promise(resolve=>setTimeout(resolve,1100));
 if(autorAditivo()!==s||!await confirmarAdmin(senha)||autorAditivo()!==s)return false;
 senha='';
 return runTransaction(db,async tx=>{
   const [autorizacao,saldo]=await Promise.all([tx.get(pedido),tx.get(ref)]);
   const salvo=conferir(saldo),d=salvo.dados;
   if(autorizacao.data()?.chave!==chave||autorizacao.data()?.alvo!==k)throw Error('Pedido substituído.');
   // Não reordenar índices de RS. Preservar os lançamentos originais fora dos saldos ativos.
   const dados={...d,arquivados:[...(d.arquivados||[]),k]};
   tx.set(ref,{...salvo,dados,updatedAt:Math.max(Date.now(),Number(salvo.updatedAt||0)+1)});
   tx.delete(pedido);
   return dados;
 });
}

export async function salvarSaldoNFNaNuvem(dados,base) {
  if(atual()?.role!=='admin'||!Array.isArray(dados?.materiais)||!Array.isArray(dados?.nfs))throw Error('Saldo inválido.');
  const ref=REF_SALDO_NF(),materiais=dados.materiais,nfs=dados.nfs;
  return runTransaction(db,async tx=>{
    const anterior=(await tx.get(ref)).data()||{};
    const salvo=anterior.dados||{};
    if(base){
      // Firestore pode retornar as chaves dos mapas em outra ordem.
      const norm=v=>Array.isArray(v)?v.map(norm):v&&typeof v==='object'
        ?Object.fromEntries(Object.keys(v).sort().map(k=>[k,norm(v[k])])):v;
      const foto=x=>JSON.stringify(norm([x.materiais||[],x.nfs||[]]));
      if(foto(base)!==foto(salvo))throw Error('Saldo alterado por outra sessão.');
    }
    // Não substituir contratos, aditivos ou campos de outros módulos por listas antigas.
    tx.set(ref,{...anterior,dados:{...salvo,materiais,nfs},updatedAt:Math.max(Date.now(),Number(anterior.updatedAt||0)+1)});
  });
}

export async function carregarSaldoNFDaNuvem() {
  const snap = await getDoc(REF_SALDO_NF());
  return snap.exists() ? (snap.data().dados ?? null) : null;
}

export function escutarMudancasSaldoNF(callback) {
  return onSnapshot(REF_SALDO_NF(), (snap) => {
    if (!snap.exists()) return;
    callback(snap.data().dados ?? { materiais: [], nfs: [] });
  });
}

// Estoque, histórico, comprovante e evento são confirmados juntos pelo Firestore.
function eventoDeCampo(tx, u, evento, alvo) {
  const origem=window.document?.body?.classList?.contains('capacitor')?'Aplicativo':'Site';
  tx.set(doc(db,'auditoria',evento+'_'+u.obra+'_'+alvo), {
    uid:u.uid,quando:serverTimestamp(),obra:u.obra,evento,alvo,origem
  });
}
export async function registrarRetiradaNaNuvem(p) {
  const u=atual();
  if(!u?.obra||!['admin','almoxarife'].includes(u.role)) throw Error('Acesso indisponível.');
  const chave=p?.operacao;
  if(typeof chave!=='string'||!/^[A-Za-z0-9_-]{1,80}$/.test(chave)
    || !Number.isFinite(p.quantidade)||p.quantidade<1||!Number.isSafeInteger(p.materialId)
    ||!Number.isSafeInteger(p.id)||!Number.isFinite(Date.parse(p.dataHora)))throw Error('Retirada inválida.');
  const m={operacao:chave,id:p.id,materialId:p.materialId,quantidade:p.quantidade,
    dataHora:p.dataHora,lancadoPor:u.uid,tipo:'saida',origem:'baixa_estoque'};
  for(const k of ['responsavel','funcao','setor','motivo','observacoes']){
    m[k]=String(p[k]??'').trim();if(m[k].length>2000)throw Error('Campo muito extenso.');
  }
  if(!m.responsavel||!m.motivo)throw Error('Dados incompletos.');
  const recibo=refObra('retiradas',chave),a=REF_MATERIAIS(),b=REF_MOVIMENTACOES();
  return runTransaction(db, async tx=>{
    const [r,ma,mo]=await Promise.all([tx.get(recibo),tx.get(a),tx.get(b)]);
    if(u!==atual())throw Error('Sessão encerrada.');
    const x=ma.data()||{},y=mo.data()||{};
    const estoque=Number(y.materiaisUpdatedAt)>Number(x.updatedAt||0)&&Array.isArray(y.materiais)?y.materiais:x.materiais??y.materiais;
    const lista=y.movimentacoes??[];
    if(!Array.isArray(estoque)||!Array.isArray(lista))throw Error('Estoque indisponível.');
    if(p.plano)m.plano=p.plano;
    if(r.exists()){
      const ant=r.data();
      if(ant.uid!==u.uid||!Object.entries(m).every(([k,v])=>(k==="plano"?Array.isArray(ant.movimento.plano)&&ant.movimento.plano.length===v.length&&v.every((p,i)=>p.q===ant.movimento.plano[i].q&&p.codigo===ant.movimento.plano[i].codigo):ant.movimento?.[k]===v)))throw Error('Operação divergente.');
      return {materiais:estoque,movimentacoes:lista,duplicada:true};
    }
    const linhas=estoque.filter(a=>a.id===m.materialId);
    if(linhas.length!==1||lista.some(x=>x.id===m.id||x.operacao===chave))throw Error('Atualize os registros.');
    const linha=linhas[0],saldo=Number(linha.quantidade);
    if(!Number.isFinite(saldo)||saldo<m.quantidade)throw erroValidacaoKit('Saldo insuficiente. Confira o estoque.');
    const troca=linha.lotes||p.plano?globalThis.Lotes.aplicar(linha,m.quantidade,p.plano):{};
    const materiais=estoque.map(a=>a===linha?{...a,...troca,quantidade:saldo-m.quantidade,dataAtualizacao:m.dataHora}:a);
    const movimento={...m,materialNome:linha.nome},movimentacoes=[movimento,...lista];
    const versao=Math.max(Date.now(),Number(x.updatedAt||0)+1,Number(y.materiaisUpdatedAt||0)+1);
    tx.set(a,{materiais,updatedAt:versao},{merge:true});
    tx.set(b,{materiais,materiaisUpdatedAt:versao,movimentacoes,updatedAt:versao},{merge:true});
    tx.set(recibo,{uid:u.uid,quando:serverTimestamp(),movimento});
    eventoDeCampo(tx,u,'estoque',chave);
    return {materiais,movimentacoes,duplicada:false};
  });
}

export async function conferirRetirada(chave){
 const u=atual();
 if(!['almoxarife','admin'].includes(u?.role)||!/^[a-zA-Z0-9_-]{1,80}$/.test(chave))throw Error();
 const doc=await getDocFromServer(refObra('retiradas',chave));
 if(u!==atual()||doc.exists()&&doc.data().uid!==u.uid)throw Error();
 return doc.exists();
}


// O histórico privado e o acréscimo financeiro são confirmados na mesma transação.
function autorAditivo(){
 const s=atual();
 if(!s||s.area!=='obra'||!s.obra||s.role!=='admin')throw Error('Acesso não permitido.');
 return s;
}
function refRS(s,id){return doc(db,'obras',s.obra,'aditivos',id)}
async function lerContratos(){
 const s=autorAditivo(),snap=await getDocFromServer(REF_SALDO_NF());
 if(s!==autorAditivo())throw Error();
 const d=snap.data()?.dados||{};
 if((d.contratos!=null&&!Array.isArray(d.contratos))||(d.aditivos!=null&&!Array.isArray(d.aditivos)))throw Error();
 const linhas=globalThis.Operacao.financeiro(d).linhas;
 return {contratos:linhas.map(x=>x.c),linhas,aditivos:d.aditivos||[],obra:s.obra};
}
async function historicoRS(item){
 const s=autorAditivo(),snap=await getDocFromServer(refRS(s,item.id));
 if(s!==autorAditivo())throw Error();
 const d=snap.data();
 if(!d||d.contratoId!==item.contratoId||d.centavos!==Math.round(item.valor*100))throw Error();
 return d;
}
async function lancarRS(p){
 const s=autorAditivo(),ref=REF_SALDO_NF(),id='rs_'+p.indice+'_'+p.rs;
 const recibo=refRS(s,id);
 if(p.obra!==s.obra||!Number.isSafeInteger(p.centavos)||p.centavos<1||p.centavos>999999999999||!/^[A-Z0-9][A-Z0-9._-]{0,47}$/.test(p.rs)||p.motivo.trim().length<3||p.motivo.length>500)throw Error();
 return runTransaction(db,async tx=>{
   const [snap,ja]=await Promise.all([tx.get(ref),tx.get(recibo)]);
   if(s!==autorAditivo()||p.obra!==s.obra)throw Error();
   if(ja.exists())throw Object.assign(Error(),{tipo:'duplicada'});
   const salvo=snap.data(),d=salvo.dados,c=d.contratos[p.indice],antes=d.aditivos??[];
   if(d.arquivados?.includes('c:'+c.id)||!Array.isArray(antes)||c.id!==p.contratoId||JSON.stringify([c,antes])!==p.base)throw Object.assign(Error(),{tipo:'conflito'});
   const a={id,contratoId:c.id,valor:p.centavos/100};
   tx.set(recibo,{contratoId:c.id,indice:p.indice,posicao:antes.length,rs:p.rs,centavos:p.centavos,uid:s.uid,autor:s.nome,quando:serverTimestamp(),data:p.data,motivo:p.motivo.trim()});
   tx.set(ref,{...salvo,dados:{...d,aditivos:[...antes,a]},updatedAt:Math.max(Date.now(),Number(salvo.updatedAt||0)+1)});
 });
}
if(typeof window!=='undefined')window.aditivosObra=Object.freeze({ler:lerContratos,historico:historicoRS,gravar:lancarRS});


// Sempre consultar as duas cópias mantidas pelo aplicativo anterior.
async function mudarEstoque(fn) {
 const s=atual();
 if(s?.area!=='obra'||!s.obra||!['admin','almoxarife'].includes(s.role))throw Error();
 const a=REF_MATERIAIS(),b=REF_MOVIMENTACOES(),g=REF_GRUPOS_MATERIAIS();
 return runTransaction(db, async tx=>{
   const [ma,mo]=await Promise.all([tx.get(a),tx.get(b)]);
   const x=ma.data()||{},y=mo.data()||{};
   const ms=Array.isArray(y.materiais)&&(!Array.isArray(x.materiais)||Number(y.materiaisUpdatedAt)>Number(x.updatedAt||0))?y.materiais:x.materiais||[];
   if(!Array.isArray(ms)||atual()!==s)throw Error();
   const {materiais,resultado,grupos,movimento}=await fn(ms,tx,g,y,s);
   if(atual()!==s)throw Error();
   const updatedAt=Math.max(Date.now(),Number(x.updatedAt||0)+1,Number(y.materiaisUpdatedAt||0)+1);
   if(grupos)tx.set(g,{grupos,updatedAt},{merge:true});
   if(materiais){
     tx.set(a,{materiais,updatedAt},{merge:true});
     tx.set(b,{materiais,materiaisUpdatedAt:updatedAt,...(movimento?{movimentacoes:[movimento,...(y.movimentacoes||[])],updatedAt}:{})},{merge:true});
   }
   return resultado;
 });
}
export async function renomearGrupo(antigo,novo){
 const norm=x=>String(x||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toLocaleLowerCase('pt-BR');
 if(typeof novo!=='string'||!norm(novo)||novo.length>40||!norm(antigo)||novo==='__sem_grupo__')throw Error();
 return mudarEstoque(async(ms,tx,ref)=>{
   const origem=(await tx.get(ref)).data()?.grupos;
   if(!Array.isArray(origem)||origem.filter(n=>n===antigo).length!==1||origem.some(n=>n!==antigo&&norm(n)===norm(novo)))throw Error();
   const grupos=origem.map(g=>g===antigo?novo:g);
   let mudou=false;
   const materiais=ms.map(m=>{
     if(!Array.isArray(m.grupos)||!m.grupos.some(g=>norm(g)===norm(antigo)))return m;
     mudou=true;
     return {...m,grupos:[...new Set(m.grupos.map(g=>norm(g)===norm(antigo)?novo:g))]};
   });
   return {grupos,materiais:mudou?materiais:null,resultado:grupos};
 });
}
export async function regularizarEstoque(id,versao,parcelas,operacao){
 const L=globalThis.Lotes;
 L.exigir(/^[a-f0-9]{32}$/.test(operacao),'Identificação inválida.');
 return mudarEstoque(async(ms,tx,g,y,s)=>{
   const itens=ms.filter(x=>x.id===id),m=itens[0];
   L.exigir(itens.length===1,'Atualize o estoque antes de continuar.');
   if(m.conferencia?.id===operacao&&m.conferencia.uid===s.uid)return {resultado:m};
   L.exigir(L.versao(m)===versao,'O saldo ou os lotes mudaram. Feche, atualize o estoque e confira novamente.');
   const lotes=L.regularizar(m,parcelas),agora=new Date().toISOString();
   const novo={...m,lotes,dataAtualizacao:agora,conferencia:{id:operacao,uid:s.uid,quando:agora,anterior:L.pendente(m),restante:L.pendente({lotes})}};
   return {materiais:ms.map(x=>x===m?novo:x),resultado:novo};
 });
}

export async function receberMaterial(id,origem,n,lote,operacao){
 if(!Number.isSafeInteger(n)||n<1||!/^[a-f0-9]{32}$/.test(operacao))throw Error();
 return mudarEstoque(async(ms,tx,g,y,s)=>{
   const alvo=ms.filter(m=>m.id===id);
   if(alvo.length!==1||String(alvo[0].dataCriacao||'')!==origem)throw Error();
   const m=alvo[0],antes=Number(m.quantidade);
   const ja=(y.movimentacoes||[]).find(x=>x.operacao===operacao);
   if(ja){
     if(ja.materialId!==id||ja.quantidade!==n||ja.lancadoPor!==s.uid||ja.tipo!=='entrada'||ja.lote!==(lote?.codigo||''))throw Error();
     return {resultado:m};
   }
   if(!Number.isSafeInteger(antes)||antes<0||!Number.isSafeInteger(antes+n)||!!m.lotes!==!!lote)throw Error();
   const dataHora=new Date().toISOString();
   const proximo={...m,quantidade:antes+n,dataAtualizacao:dataHora};
   if(m.lotes){
     const L=globalThis.Lotes;L.conferir(m);
     if(lote.validade<L.dia())throw erroValidacaoKit('Não é possível receber lote vencido.');
     const item=m.lotes.find(l=>L.normalizar(l.codigo)===L.normalizar(lote.codigo));
     if(item?.pendente)throw erroValidacaoKit('Regularize o saldo existente desse lote antes de registrar uma entrada.');
     if(item&&['validade','fabricacao','local','custo'].some(k=>(item[k]??'')!==(lote[k]??'')))throw erroValidacaoKit('Este lote já tem dados diferentes. Confira a identificação.');
     proximo.lotes=item?m.lotes.map(l=>l===item?{...l,saldo:l.saldo+n}:l):[...m.lotes,{...lote,saldo:n}];
     L.conferir(proximo);
   }
   const movimento={id:Date.now()*1000+Math.floor(Math.random()*1000),operacao,materialId:id,materialNome:m.nome,tipo:'entrada',origem:'recebimento',lancadoPor:s.uid,quantidade:n,dataHora,lote:lote?.codigo||'',motivo:'Entrada de estoque'};
   return {materiais:ms.map(x=>x===m?proximo:x),movimento,resultado:proximo};
 });
}


// Consulta de etiqueta. O código nunca escolhe banco, obra, conta ou ação.
export async function dadosEtiqueta(tipo) {
 const s=atual();
 if (!s?.uid || s.area!=='obra' || !s.obra || !['admin','almoxarife','engenharia','go'].includes(s.role)
   || !['M','E'].includes(tipo)) throw Error('Consulta indisponível.');
 const material=tipo==='M';
 const refs=[doc(db,'acessos',s.uid),doc(db,'obras',s.obra),
   material?REF_MATERIAIS():REF_EQUIPAMENTOS_LOCACAO(),
   material?REF_MOVIMENTACOES():REF_ENTREGAS_MATERIAIS()];
 const resultado=await runTransaction(db,async tx=>{
   if(atual()!==s) throw Error();
   const [p,o,a,b]=await Promise.all(refs.map(r=>tx.get(r)));
   const perfil=p.data(), obra=o.data();
   const vinculo=perfil?.obras?.[s.obra];
   const papel=perfil?.geral===true || vinculo==='supervisor'?'admin':vinculo;
   if(atual()!==s || !perfil?.ativo || obra?.ativo!==true || papel!==s.role
     || !!s.geral!==(perfil.geral===true) || !!s.supervisao!==(!s.geral&&vinculo==='supervisor'))throw Error();
   const x=a.data()||{}, y=b.data()||{};
   const lista=material?(Array.isArray(y.materiais)&&(!Array.isArray(x.materiais)||Number(y.materiaisUpdatedAt)>Number(x.updatedAt||0))?y.materiais:x.materiais):x.equipamentos;
   const historico=(material?y.movimentacoes:y.registros)??[];
   if (!Array.isArray(lista)||!Array.isArray(historico)) throw Error();
   // Projeção mínima da consulta. Jamais encaminhar fotos, assinaturas ou textos de observação.
   const itens=lista.map(m=>({id:m.id,nome:m.nome,origem:material?m.dataCriacao:m.criadoEm,
     ...(material&&m.lotes?{lotes:m.lotes.map(l=>({codigo:l.codigo,validade:l.validade,saldo:l.saldo,...(l.pendente?{pendente:true}:{}),local:l.local||'',status:globalThis.Lotes.situacao(l,m.faixas)}))}:{}),
     ...(!material?{patrimonio:m.patrimonio||''}:{}),
     quantidade:material?m.quantidade:1,unidade:material?m.unidade:'un.'}));
   const operacao=['admin','almoxarife'].includes(s.role);
   const movimentos=material?historico.map(m=>({id:m.materialId,tipo:m.tipo,lotes:m.plano?.map(p=>p.codigo+" × "+p.q).join(", ")||m.lote||"",quando:m.dataHora,quantidade:m.quantidade})):
    historico.flatMap(r=>(r.itens||[]).map(i=>({
      id:i.equipamentoId,nome:i.nome,status:i.status,data:r.data,horario:r.horario,
      ...(operacao && i.equipamentoId && i.status==='Em uso'?{recebedor:r.nome,empresa:r.empresa}:{})
    })));
   return {itens,movimentos};
 });
 if(atual()!==s)throw Error();
 return resultado;
}

