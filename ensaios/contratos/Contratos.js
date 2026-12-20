// Núcleo do verificador. Uma execução por hora. Estado privado, separado por obra e contrato.
const LimitesContratos = Object.freeze([50,40,20,15,0]);
function acionarVerificacaoHora() {
 // Criar somente depois de autorizar o serviço e configurar os destinatários.
 const nome='consultarObrasAtivas';
 if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()===nome))
   ScriptApp.newTrigger(nome).timeBased().everyHours(1).create();
}
function origemContrato(id){
 if(typeof id!=='string'||!/^[a-z][a-z0-9-]{1,43}$/.test(id)||['constructor','prototype'].includes(id))throw Error('Obra inválida');
 return id==='vila-emma'?'controle/saldo_nf':'obras/'+id+'/controle/saldo_nf';
}
function emCentavos(valor){
 if(typeof valor!=='number'&&!(typeof valor==='string'&&/^-?\d+(\.\d+)?$/.test(valor.trim())))return null;
 const n=Number(valor),cent=Math.round(n*100);
 return Number.isSafeInteger(cent)&&Math.abs(cent-n*100)<0.001?cent:null;
}
function saldoFinanceiro(dados){
 const id=k=>typeof k==='number'&&Number.isSafeInteger(k)?String(k):typeof k==='string'?k.trim():'';
 if(!dados)return null;
 // Antes do primeiro aditivo a obra pode ainda não ter o campo.
 const aditivos=Object.prototype.hasOwnProperty.call(dados,'aditivos')?dados.aditivos:[];
 if(![dados.contratos,dados.nfs,aditivos].every(Array.isArray))return null;
 const itens=new Map(),duplicados=new Set();
 for(const c of dados.contratos){
  const k=id(c&&c.id);
  if(!k)continue;
  if(itens.has(k))duplicados.add(k);
  const inicial=emCentavos(c.valorInicial);
  itens.set(k,{inicial,total:inicial,gasto:0});
 }
 for(const a of aditivos){
  const k=id(a&&a.contratoId);if(!k)return null;
  if(!itens.has(k))continue;
  const v=emCentavos(a.valor);
  if(v===null){duplicados.add(k);continue}
  itens.get(k).total+=v;
 }
 for(const n of dados.nfs){
  if(!n||typeof n!=='object')return null;
  const k=id(n.contratoId);
  if(!k){if(Object.prototype.hasOwnProperty.call(n,'valor'))return null;continue}
  if(!itens.has(k))continue;
  const valor=emCentavos(n.valor);
  if(valor===null||valor<0){duplicados.add(k);continue}
  itens.get(k).gasto+=valor;
 }
 const result=new Map();
 for(const [k,c] of itens){
   const saldo=c.total-c.gasto;
   if(duplicados.has(k)||!(c.inicial>0)||c.total<=0||![c.gasto,c.total*100,saldo*100].every(Number.isSafeInteger))continue;
   result.set(k,{total:c.total,saldo});
 }
 return result;
}
function lerMudancas(obra,documento,anterior,agora){
 origemContrato(obra);
 const hora=Math.floor(agora/3600000);
 if(!Number.isSafeInteger(hora)||hora<0||(anterior&&anterior.obra!==obra))throw Error('Escopo inválido');
 const sem={estado:anterior,avisos:[]};
 if(anterior&&hora<=anterior.hora)return sem;
 const atual=saldoFinanceiro(documento&&documento.dados);
 if(!atual)return sem;
 const registros=new Map(anterior?anterior.registros:[]),avisos=[];
 for(const [id,s] of atual){
  const antes=registros.get(id);
  registros.set(id,s);
  if(!antes)continue; // Não disparar alertas retroativos na primeira leitura.
  const faixas=LimitesContratos.filter(l=>antes.saldo*100>antes.total*l&&s.saldo*100<=s.total*l);
  if(!faixas.length)continue;
  const faixa=faixas[faixas.length-1],zerado=s.saldo===0;
  avisos.push({obra,id,faixa,faixas,chave:JSON.stringify([obra,id,hora,faixa]),
    titulo:zerado?'Saldo zerado':faixa===0?'Saldo excedido':'Saldo de contrato em alerta',
    mensagem:zerado?'O saldo do contrato chegou a zero. Abra o aplicativo para conferir.':
     faixa===0?'O valor do contrato foi ultrapassado. Abra o aplicativo para conferir.':
     'O saldo atingiu '+faixa+'% ou menos. Confira se é necessário um aditivo.'});
 }
 return {estado:{obra,hora,registros:Array.from(registros)},avisos};
}
// Entrega apenas a vínculos ativos, verificados e com recebimento autorizado.
function elegivel(obra,p){
 return !!(obra&&obra.ativo===true&&p&&p.ativo===true&&p.emailVerificado===true&&p.consentimento===true&&
  p.obras&&Object.prototype.hasOwnProperty.call(p.obras,obra.id)&&['admin','supervisor','almoxarife','engenharia'].includes(p.obras[obra.id]));
}
function consultarObrasAtivas(){
 // A implantação exige o adaptador privado, permissões de envio e adesão por dispositivo.
 const canal=typeof CanalPrivado==='undefined'?canalGooglePrivado():CanalPrivado;
 if(!canal)return;
 const lock=LockService.getScriptLock();
 if(!lock.tryLock(500))return;
 try{
  const agora=Date.now();
  for(const obra of canal.obras()){
   if(obra.ativo!==true)continue;
   const caminho=origemContrato(obra.id);
   const antes=canal.estado(obra.id);
   if(antes&&antes.hora>=Math.floor(agora/3600000))continue;
   const resultado=lerMudancas(obra.id,canal.ler(caminho),antes,agora);
   if(!resultado.estado||resultado.estado===antes)continue;
   const fila=[];
   if(resultado.avisos.length){
    for(const p of canal.destinatarios(obra.id)){
     if(elegivel(obra,p))for(const aviso of resultado.avisos)fila.push({uid:p.uid,aviso});
    }
   }
   // O adaptador deve persistir a fila e o estado em conjunto, com chave única por destinatário.
   canal.guardar(obra.id,resultado.estado,fila);
  }
 }finally{lock.releaseLock()}
}
if(typeof module!=='undefined')module.exports={lerMudancas,elegivel,origemContrato,consultarObrasAtivas,acionarVerificacaoHora};
