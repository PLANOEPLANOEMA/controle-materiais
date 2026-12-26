// Motor comum do site e do APK. Datas civis da obra em São Paulo.
(function(g){
'use strict';
const dia=(d=new Date())=>{
 const p=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Sao_Paulo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(d);
 return ['year','month','day'].map(k=>p.find(a=>a.type===k).value).join('-');
};
const valido=d=>/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const exibir=d=>valido(d)?d.split('-').reverse().join('/'):'—';
function exigir(ok,t){if(!ok)throw Object.assign(Error(t),{code:'kit/validation'})}
const normalizar=t=>String(t||'').trim().toLocaleUpperCase('pt-BR');
const qtd=n=>Number.isSafeInteger(n)&&n>0;
// A conferência distribui apenas o saldo antigo. O restante continua bloqueado sem datas inventadas.
function pendente(m){
 return m.lotes?m.lotes.reduce((q,l)=>q+(l.pendente===true?l.saldo:0),0):Number(m.quantidade);
}
function versao(m){
 return JSON.stringify([m.id,m.dataCriacao,m.nome,m.quantidade,m.conferencia?.id,
   m.lotes?.map(x=>[x.codigo,x.validade,x.saldo,x.recebimento,x.local,x.fabricacao,x.custo,!!x.pendente])]);
}
function regularizar(m,parcelas){
 if(m.lotes)conferir(m);
 let livre=pendente(m);
 exigir(qtd(livre)&&Array.isArray(parcelas),'Nenhuma quantidade a regularizar.');
 const lotes=(m.lotes||[]).filter(l=>!l.pendente).map(l=>({...l}));
 const vistos=new Set();
 for(const p of parcelas){
   const codigo=normalizar(p.codigo),saldo=p.saldo,validade=p.validade||'',local=String(p.local||'').trim();
   exigir(codigo&&codigo.length<=48&&!vistos.has(codigo)&&local.length<=60,'Confira o lote, o local e os códigos repetidos.');
   exigir(qtd(saldo)&&saldo<=livre,'A quantidade informada ultrapassa o saldo a regularizar.');
   vistos.add(codigo);livre-=saldo;
   const existente=lotes.find(x=>normalizar(x.codigo)===codigo);
   if(existente){
     exigir(!!validade&&existente.validade===validade&&(!local||local===existente.local),'Esse lote já existe. Confira sua validade e seu local.');
     existente.saldo+=saldo;
   }else lotes.push({codigo,validade,saldo,local,recebimento:'',regularizado:true,...(!validade?{pendente:true}:{})});
 }
 if(livre)lotes.push({codigo:'',validade:'',recebimento:'',saldo:livre,pendente:true,regularizado:true});
 conferir({quantidade:m.quantidade,lotes});
 return lotes;
}

function conferir(m){
 const vistos=new Set();let total=0;
 exigir(Array.isArray(m.lotes)&&m.lotes.length,'Informe o lote e a validade.');
 for(const l of m.lotes){
   const k=normalizar(l.codigo);
   if(l.pendente===true){
     exigir(l.regularizado===true&&l.validade===''&&l.recebimento===''&&qtd(l.saldo)&&k.length<=48&&!vistos.has(k),'Parcela de conferência inválida.');
     vistos.add(k);total+=l.saldo;continue;
   }
   exigir(k&&k.length<=48&&!vistos.has(k),'Código de lote ausente ou repetido.');vistos.add(k);
   exigir(valido(l.validade)&&((l.regularizado===true&&l.recebimento===''&&!l.fabricacao)||(valido(l.recebimento)&&l.recebimento<=dia()))&&(!l.fabricacao||(valido(l.fabricacao)&&l.fabricacao<=l.recebimento&&l.fabricacao<=l.validade)),'Confira as datas do lote.');
   exigir(qtd(l.saldo)||l.saldo===0,'Confira a quantidade do lote.');
   total+=l.saldo;
 }
 exigir(Number.isSafeInteger(total)&&total===Number(m.quantidade),'A soma dos lotes deve ser igual à quantidade física do material.');
}
function disponiveis(m,hoje=dia()){
 conferir(m);
 return m.lotes.filter(l=>!l.pendente&&l.saldo>0&&l.validade>=hoje).sort((a,b)=>a.validade.localeCompare(b.validade)||a.recebimento.localeCompare(b.recebimento)||a.codigo.localeCompare(b.codigo));
}
function sugerir(m,n,preferido='',hoje=dia()){
 exigir(qtd(n),'Confira a quantidade solicitada.');
 let op=disponiveis(m,hoje);
 if(preferido){
  const l=op.find(l=>l.codigo===preferido);
  exigir(l,'O lote selecionado venceu ou está sem saldo.');
  op=[l,...op.filter(x=>x!==l)];
 }
 const plano=[];
 for(const l of op){
   if(!n)break;const retirar=Math.min(l.saldo,n);n-=retirar;
   plano.push({codigo:l.codigo,q:retirar});
 }
 exigir(!n,pendente(m)?'Saldo válido insuficiente. Há '+pendente(m)+' a conferir.':'Saldo válido insuficiente. Lotes vencidos não podem sair.');
 return plano;
}
function aplicar(m,n,plano,estorno=false,hoje=dia()){
 exigir(qtd(n),'Quantidade inválida.');
 if(!m.lotes){exigir(!plano,'Cadastro de lote alterado. Confira o estoque.');return {}}
 conferir(m);
 exigir(Array.isArray(plano)&&plano.length,'Confira os lotes antes de continuar.');
 const lotes=m.lotes.map(l=>({...l})),vistos=new Set();let total=0;
 for(const p of plano){
   const l=lotes.find(x=>x.codigo===p.codigo);
   exigir(l&&!l.pendente&&qtd(p.q)&&!vistos.has(l.codigo),'Divergência no lote. Confira a seleção.');
   vistos.add(l.codigo);
   exigir(estorno||(l.validade>=hoje&&l.saldo>=p.q),'O saldo ou a validade do lote mudou. Confira a retirada.');
   l.saldo+=estorno?p.q:-p.q;total+=p.q;
 }
 exigir(total===n,'O total dos lotes não confere.');
 conferir({lotes,quantidade:Number(m.quantidade)+(estorno?n:-n)});
 return {lotes};
}
function situacao(l,faixas=[30,15,7],hoje=dia()){
 if(l.pendente)return "A conferir";
 const dias=Math.round((Date.parse(l.validade)-Date.parse(hoje))/86400000);
 return dias<0?'Vencido':dias<=faixas[2]?'Crítico':dias<=faixas[1]?'Alerta':dias<=faixas[0]?'Atenção':'Regular';
}
function listar(ms){
 return ms.flatMap(m=>(m.lotes||[]).filter(l=>l.saldo>0).map(l=>({nome:m.nome,codigo:l.codigo||"Sem lote",validade:l.validade,local:l.local||'',saldo:l.saldo,
 status:situacao(l,m.faixas),valor:l.custo!=null&&l.custo>0?l.custo*l.saldo/100:null}))).sort((a,b)=>a.validade.localeCompare(b.validade));
}
g.Lotes=Object.freeze({pendente,regularizar,versao,dia,valido,exibir,exigir,normalizar,conferir,disponiveis,sugerir,aplicar,situacao,listar});
})(typeof globalThis==='object'?globalThis:window);
