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
// Valores monetários são armazenados em reais e somados em centavos inteiros.
function centavos(v){
 const n=num(v),t=Math.round(n*100);
 return n==null||!Number.isSafeInteger(t)||Math.abs(t-n*100)>.0001?null:t;
}
function digitarBR(v){
 const s=String(v??'').trim().replace(/^R\$\s*/,'');
 if(!/^(?:(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?|\d+\.\d{1,2})$/.test(s))return null;
 const n=centavos(/^\d+\.\d{1,2}$/.test(s)?s:s.replace(/\./g,'').replace(',','.'));
 return n>0&&n<=999999999999?n/100:null;
}
function financeiro(d){
 const cs=lista(d,'contratos'),anteriores=lista(d,'materiais'),notas=lista(d,'nfs'),ad=lista(d,'aditivos');
 const chave=k=>k==null?'':String(k).trim(),desativados=new Set(d?.arquivados||[]);
 const linhas=[],vinculos=new Map();
 function registrar(k,c,i,legado){
   if(!chave(c.id)||vinculos.has(k))throw Error('Registro de contrato ambíguo.');
   const item={k,c,i,legado,notas:[],extras:[],arquivado:desativados.has(k)};
   vinculos.set(k,item);
   if(!item.arquivado)linhas.push(item);
   return item;
 }
 cs.forEach((c,i)=>{
   const x=registrar('c:'+chave(c.id),c,i,false);
   if(c.origem!=null){
     const k='m:'+chave(c.origem);
     if(vinculos.has(k))throw Error('Origem já confirmada.');
     vinculos.set(k,x);
   }
 });
 anteriores.forEach((m,i)=>{
   const k='m:'+chave(m.id);
   if(!vinculos.has(k))registrar(k,m,i,true);
 });
 const visiveis=[];
 notas.forEach((n,i)=>{
   const k=chave(n.contratoId)?'c:'+chave(n.contratoId):'m:'+chave(n.materialId);
   const x=vinculos.get(k);
   if(x?.arquivado)return;
   if(x)x.notas.push(n);
   visiveis.push({n,x,i});
 });
 for(const a of ad)vinculos.get('c:'+chave(a.contratoId))?.extras.push(a);
 for(const x of linhas){
   const c=x.c;
   x.nome=txt(c.nome)||'Sem nome';
   x.margem=num(x.legado?c.margem:c.alertaPercentual)??20;
   x.key='pendente';x.status=x.legado?'Confirmar valor':'Conferir valores';
   if(x.legado)continue;
   const inicio=centavos(c.valorInicial);
   const extras=x.extras.map(a=>centavos(a.valor));
   if(!(inicio>0)||extras.includes(null))continue;
   const adicional=extras.reduce((a,b)=>a+b,0),total=inicio+adicional;
   if(!(total>0)||!Number.isSafeInteger(total))continue;
   Object.assign(x,{inicio,adicional,total});
   const valores=x.notas.map(n=>centavos(n.valor));
   x.pendentes=valores.filter(v=>!(v>0)).length;
   if(x.pendentes)continue;
   const usado=valores.reduce((a,b)=>a+b,0),saldo=total-usado;
   if(!Number.isSafeInteger(usado)||!Number.isSafeInteger(saldo))continue;
   const limiar=Math.round(total*x.margem/100);
   const [key,status]=saldo<0?['excedido','Excedido']:saldo===0?['zerado','Esgotado']:
     saldo<=limiar?['critico','Crítico']:saldo<=limiar*1.5?['atencao','Atenção']:['ok','Saldo OK'];
   Object.assign(x,{usado,saldo,key,status,limiar});
 }
 return {linhas,visiveis,vinculos};
}

function montar(doc,restrito=false){
 const x=doc.materiais,y=doc.movimentacoes;
 const usarCopia=y&&Array.isArray(y.materiais)&&(!Array.isArray(x?.materiais)||Number(y.materiaisUpdatedAt)>Number(x?.updatedAt||0));
 const base=lista(usarCopia?y:x,'materiais');
 const indices=new Map();
 const materiais=base.map((m,i)=>{
   const chave=txt(m.id);
   if(chave)indices.set(chave,indices.has(chave)?null:i);
   return {nome:txt(m.nome),unidade:txt(m.unidade),quantidade:num(m.quantidade),
    ...(Array.isArray(m.lotes)&&globalThis.Lotes?{validade:globalThis.Lotes.listar([m]).map(({codigo,validade,saldo,status,local})=>({codigo,validade,saldo,status,local}))}:{}),minimo:num(m.estoqueMinimo??m.quantidadeMinima)};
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
 const extras=lista(nf,'aditivos');
 const fin=financeiro(nf);
 const reais=n=>Number.isSafeInteger(n)?n/100:null;
 const contratos=fin.linhas.filter(x=>!x.legado).map(x=>({
   nome:x.nome,fornecedor:txt(x.c.fornecedor),data:txt(x.c.dataInicio),
   situacao:x.key==='pendente'?'Sem apuração':x.status,
   ...(restrito?{}:{valorInicial:reais(x.inicio),alerta:x.margem,...(x.total&&x.saldo!=null?{disponivel:arred(x.saldo*100/x.total)}:{})})
 }));
 const saldos=[...fin.linhas].sort((a,b)=>Number(b.legado)-Number(a.legado)).map(x=>{
   // Registros antigos ainda não confirmados conservam a unidade original no relatório.
   if(x.legado){
     const m=x.c,contrato=num(m.contrato),valores=x.notas.map(n=>num(n.quantidade));
     const usado=valores.includes(null)?null:valores.reduce((a,b)=>a+b,0);
     const saldo=contrato===null||usado===null||!Array.isArray(nf.nfs)?null:arred(contrato-usado);
     const limite=contrato*x.margem/100;
     return {nome:x.nome,unidade:txt(m.unidade),contrato,usado,saldo,status:saldo===null?'Conferir saldo':saldo<0?'Excedido':saldo===0?'Esgotado':saldo<=limite?'Crítico':saldo<=limite*1.5?'Atenção':'Regular'};
   }
   return {nome:x.nome,unidade:'R$',contrato:restrito?null:reais(x.total),usado:restrito?null:reais(x.usado),saldo:restrito?null:reais(x.saldo),status:x.status};
 });

 const ausentes=[];
 for(const [rotulo,valor] of Object.entries({materiais:(usarCopia?y:x)?.materiais,movimentos:y?.movimentacoes,
   equipamentos:doc.equipamentos_locacao?.equipamentos,emprestados:doc.entregas_materiais?.registros,
   contratos:nf?.contratos,saldos:nf?.materiais,romaneios:doc.dados?.registros}))if(!Array.isArray(valor))ausentes.push(rotulo);
 return {ausentes,materiais,movimentos,equipamentos,emprestados,contratos,saldos,romaneios,
   aditivos:extras.filter(a=>!nf?.arquivados?.includes("c:"+a.contratoId)).length,semEstado:semEstado.length,conflitos:abertos.length,fonteEstoque:usarCopia?'compatibilidade':'principal'};
}
async function ler(buscar,restrito=false){
 const docs=await Promise.all(chaves.map(async k=>[k,await buscar(k)]));
 return montar(Object.fromEntries(docs),restrito);
}
const api=Object.freeze({centavos,digitarBR,financeiro,chaves:Object.freeze(chaves),montar,ler});
if(typeof module!=='undefined'&&module.exports)module.exports=api;root.Operacao=api;
})(globalThis);
