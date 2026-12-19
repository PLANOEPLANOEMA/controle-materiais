// Transformação única dos seis documentos. Não acessa rede, DOM nem armazenamento.
(function(root){
'use strict';
const chaves=['materiais','movimentacoes','equipamentos_locacao','entregas_materiais','saldo_nf','dados'];
const txt=x=>['string','number'].includes(typeof x)?String(x).trim().slice(0,240):'';
const num=x=>typeof x==='number'&&Number.isFinite(x)?x:typeof x==='string'&&/^-?\d+(\.\d+)?$/.test(x.trim())&&Number.isFinite(Number(x))?Number(x):null;
const lista=(d,k)=>{
 if(d==null||!Object.hasOwn(d,k))return [];
 if(!Array.isArray(d[k])||d[k].some(x=>x===null||typeof x!=='object'||Array.isArray(x)))throw Error('Lista incompatível. Atualize a origem.');
 return d[k];
};
const arred=n=>Math.round(n*1e6)/1e6||0;
function montar(doc,restrito=false){
 const x=doc.materiais,y=doc.movimentacoes;
 const usarCopia=y&&Array.isArray(y.materiais)&&(!Array.isArray(x?.materiais)||Number(y.materiaisUpdatedAt)>Number(x?.updatedAt||0));
 const base=lista(usarCopia?y:x,'materiais');
 const indices=new Map();
 const materiais=base.map((m,i)=>{
   const chave=txt(m.id);
   if(chave)indices.set(chave,indices.has(chave)?null:i);
   return {nome:txt(m.nome),unidade:txt(m.unidade),quantidade:num(m.quantidade),minimo:num(m.estoqueMinimo??m.quantidadeMinima)};
 });
 const movimentos=lista(y,'movimentacoes').map(m=>({indice:indices.get(txt(m.materialId))??null,materialNome:txt(m.materialNome),quantidade:num(m.quantidade),tipo:txt(m.tipo),dataHora:txt(m.dataHora||m.data)}));
 const entregas=lista(doc.entregas_materiais,'registros');
 const usados=new Set(),abertos=[],incertos=new Set(),emprestados=[],semEstado=[];
 for(const r of entregas)for(const it of lista(r,'itens')){
    const id=txt(it.equipamentoId),item={nome:txt(it.nome),data:txt(r.data),horario:txt(r.horario)};
    if(it.status==='Em uso'){
      if(id&&usados.has(id))abertos.push(id);
      if(id)usados.add(id);
      emprestados.push(item);
    }else if(it.status!=='Concluído'){
      if(id)incertos.add(id);
      semEstado.push(item);
    }
 }
 const equipamentos=lista(doc.equipamentos_locacao,'equipamentos').map(m=>{
   const id=txt(m.id);
   return {nome:txt(m.nome),locadora:txt(m.empresaLocacao),data:txt(m.dataLocacao),
     situacao:usados.has(id)?'Em uso':!id||incertos.has(id)?'Conferir vínculo':'Sem empréstimo vinculado'};
 });
 const romaneios=lista(doc.dados,'registros').map(r=>({
   empresa:txt(r.empresa),material:txt(r.material),quantidade:num(r.quantidade),data:txt(r.data),
   horario:txt(r.horario),status:['Em Aberto','Parcial','Concluído'].includes(r.status)?r.status:'Sem status'
 }));
 const nf=doc.saldo_nf?.dados;
 if(doc.saldo_nf!=null&&(!nf||typeof nf!=='object'||Array.isArray(nf)))throw Error('Documento de saldo incompatível.');
 const notas=lista(nf,'nfs'),extras=lista(nf,'aditivos');
 // Só há apuração com lançamentos financeiros explícitos. NF de quantidade não é valor.
 const cadastro=lista(nf,'contratos');
 function classificar(c){
   const inicial=num(c.valorInicial),alerta=num(c.alertaPercentual),id=txt(c.id);
   const sem={situacao:'Sem apuração'};
   if(!id||cadastro.filter(a=>txt(a.id)===id).length!==1||!(inicial>0)||!(alerta>0&&alerta<=100)||!Array.isArray(nf?.aditivos))return sem;
   const lanc=notas.filter(n=>txt(n.contratoId)===id),adit=extras.filter(n=>txt(n.contratoId)===id);
   if(!lanc.length||extras.some(a=>!txt(a.contratoId))||notas.some(n=>Object.hasOwn(n,'valor')&&!txt(n.contratoId)))return sem;
   const cents=n=>Math.round(n*100);
   if([...lanc,...adit].some(n=>num(n.valor)===null||!Number.isSafeInteger(cents(num(n.valor))))||lanc.some(n=>num(n.valor)<0))return sem;
   const total=cents(inicial)+adit.reduce((s,a)=>s+cents(num(a.valor)),0);
   const resto=total-lanc.reduce((s,n)=>s+cents(num(n.valor)),0);
   if(total<=0||![total,resto].every(Number.isSafeInteger))return sem;
   const situacao=resto<0?'Excedido':resto===0?'Esgotado':resto*100<=total*alerta?'Crítico':'Regular';
   return restrito?{situacao}:{situacao,disponivel:arred(resto*100/total)};
 }
 const contratos=cadastro.map(c=>({
   ...classificar(c),
   nome:txt(c.nome),fornecedor:txt(c.fornecedor),data:txt(c.dataInicio),
   ...(restrito?{}:{valorInicial:num(c.valorInicial),alerta:num(c.alertaPercentual)})
 }));
 const lancamentos=new Map();
 for(const n of notas){
   const k=txt(n.materialId);if(!k)continue;
   const v=num(n.quantidade);
   const anterior=lancamentos.has(k)?lancamentos.get(k):0;
   lancamentos.set(k,v===null||anterior===null?null:anterior+v);
 }
 const saldos=lista(nf,'materiais').map(m=>{
   const k=txt(m.id),contrato=num(m.contrato),usado=!k?null:lancamentos.has(k)?lancamentos.get(k):0;
   const saldo=contrato===null||usado===null||!Array.isArray(nf?.nfs)?null:arred(contrato-usado),margem=num(m.margem);
   const limite=contrato!==null&&margem!==null?contrato*margem/100:null;
   const status=saldo===null?'Conferir saldo':saldo<0?'Excedido':saldo===0?'Esgotado':limite===null?'Sem margem':saldo<=limite?'Crítico':saldo<=limite*1.5?'Atenção':'Regular';
   return {nome:txt(m.nome),unidade:txt(m.unidade),contrato,usado:usado===null?null:arred(usado),saldo,status};
 });
 const ausentes=[];
 for(const [rotulo,valor] of Object.entries({materiais:(usarCopia?y:x)?.materiais,movimentos:y?.movimentacoes,
   equipamentos:doc.equipamentos_locacao?.equipamentos,emprestados:doc.entregas_materiais?.registros,
   contratos:nf?.contratos,saldos:nf?.materiais,romaneios:doc.dados?.registros}))if(!Array.isArray(valor))ausentes.push(rotulo);
 return {ausentes,materiais,movimentos,equipamentos,emprestados,contratos,saldos,romaneios,
   aditivos:extras.length,semEstado:semEstado.length,conflitos:abertos.length,fonteEstoque:usarCopia?'compatibilidade':'principal'};
}
async function ler(buscar,restrito=false){
 const docs=await Promise.all(chaves.map(async k=>[k,await buscar(k)]));
 return montar(Object.fromEntries(docs),restrito);
}
const api=Object.freeze({chaves:Object.freeze(chaves),montar,ler});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Operacao=api;
})(globalThis);
