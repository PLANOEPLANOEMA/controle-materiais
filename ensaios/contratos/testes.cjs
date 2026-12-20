const {lerMudancas:ler,origemContrato:origem,elegivel,consultarObrasAtivas:verificar,acionarVerificacaoHora:agendar}=require('./Contratos.js');
const assert=require('node:assert/strict'),test=require('node:test');
const hora=3600000,obra='vila-emma',doc=(saldo,a=0)=>({dados:{contratos:[{id:'c1',valorInicial:100}],materiais:[{id:7,contrato:9}],aditivos:a?[{contratoId:'c1',valor:a}]:[],nfs:[{contratoId:'c1',valor:Math.round((100+a-saldo)*100)/100}]}});
const medir=(s,h=0,e=null)=>ler(obra,doc(s),e,h*hora);
for(const t of [50,40,20,15,0])test('Limiar exato '+t,()=>{
 const a=medir(t+0.01),b=medir(t,1,a.estado);
 assert.equal(b.avisos.length,1);assert.equal(b.avisos[0].faixa,t);
 assert.equal(medir(t,2,b.estado).avisos.length,0);
 assert.equal(medir(t-0.01,3,b.estado).avisos.length,0);
});
test('Um alerta com prioridade para esgotamento',()=>{
 const r=medir(-8,1,medir(55).estado);assert.equal(r.avisos.length,1);
 assert.deepEqual(r.avisos[0].faixas,[50,40,20,15,0]);assert.equal(r.avisos[0].titulo,'Saldo excedido');
 assert.equal(medir(-14,2,r.estado).avisos.length,0);
});
test('Regular e em queda sem cruzar limite',()=>{assert.deepEqual(medir(46,1,medir(49).estado).avisos,[])});
test('Contrato anterior aos aditivos, queda direta a zero e 24 horas sem repetição',()=>{
 const antigo=(s,h,e)=>{const d=doc(s);delete d.dados.aditivos;return ler(obra,d,e,h*hora)};
 const inicio=antigo(85,0,null),fim=antigo(0,1,inicio.estado);
 assert.deepEqual(fim.avisos.map(x=>x.titulo),['Saldo zerado']);
 assert.deepEqual(fim.avisos[0].faixas,[50,40,20,15,0]);
 let estado=fim.estado;
 for(let h=2;h<=25;h++){const r=antigo(0,h,estado);assert.deepEqual(r.avisos,[]);estado=r.estado}
 const recuperado=ler(obra,doc(8,8),estado,hora*26);
 assert.deepEqual(recuperado.avisos,[]);
 assert.deepEqual(ler(obra,doc(0,8),recuperado.estado,hora*27).avisos.map(x=>x.titulo),['Saldo zerado']);
});
test('Lista de aditivos corrompida não pode zerar o contrato',()=>{
 const d=doc(0);d.dados.aditivos=null;const e=medir(12).estado;
 assert.deepEqual(ler(obra,d,e,hora),{estado:e,avisos:[]});
});
test('Iniciar sem spam e preservar a montagem de todos os limites',()=>{
 let e=null;const saida=[];
 [62,54,50,49,48,40,40,27,20,15,14,0,0,-1].forEach((s,i)=>{const r=medir(s,i,e);e=r.estado;saida.push(...r.avisos.map(x=>x.faixa))});assert.deepEqual(saida,[50,40,20,15,0]);assert.deepEqual(medir(0).avisos,[]);
});
test('Ignorar materiais e NF por quantidade',()=>{
 const d=doc(90);d.dados.nfs.push({materialId:7,quantidade:99});d.dados.materiais[0].contrato=1;
 assert.deepEqual(ler(obra,d,medir(90).estado,hora).avisos,[]);
});
test('Reativar limiar só após recuperação via aditivo',()=>{
 const primeiro=medir(45).estado,alto=ler(obra,doc(95,50),primeiro,hora);
 assert.deepEqual(alto.avisos,[]);let novo=ler(obra,doc(75,50),alto.estado,hora*2);
 assert.deepEqual(novo.avisos[0].faixas,[50]);
});
test('Duas obras não compartilham estado',()=>{
 assert.throws(()=>ler('outra',doc(5),medir(58).estado,hora));assert.equal(origem(obra),'controle/saldo_nf');assert.equal(origem('nova'),'obras/nova/controle/saldo_nf');
});
test('Dados inválidos não geram esgotamento',()=>{
 const d=doc(8);delete d.dados.nfs[0].valor;assert.deepEqual(ler(obra,d,medir(55).estado,hora).avisos,[]);
});
test('Sem conta inativa, outro vínculo ou aparelho sem adesão',()=>{
 const o={id:obra,ativo:true},p={ativo:true,consentimento:true,emailVerificado:true,obras:{[obra]:'engenharia'}};
 assert(elegivel(o,p));for(const v of [{ativo:false},{consentimento:false},{emailVerificado:false},{obras:{beta:'supervisor'}}])assert(!elegivel(o,{...p,...v}));
});
test('Acionador horário único, uma leitura por hora e por obra, sem reenvios',()=>{
 const t=[];let e=null,saldo=84,envios=0,leituras=0;
 global.ScriptApp={getProjectTriggers:()=>t,newTrigger:n=>({timeBased:()=>({everyHours:h=>{assert.equal(h,1);return {create:()=>t.push({getHandlerFunction:()=>n})}}})})};
 global.LockService={getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})};
 global.CanalPrivado={obras:()=>[{ativo:true,id:obra},{ativo:false,id:'nova'}],estado:()=>e,ler:()=>{leituras++;return doc(saldo)},destinatarios:()=>[{ativo:true,consentimento:true,emailVerificado:true,uid:'v',obras:{[obra]:'admin'}}],guardar:(o,state,f)=>{e=state;envios+=f.length}};
 agendar();agendar();assert.equal(t.length,1);const antigo=Date.now;let h=100;
 try{Date.now=()=>h*hora;verificar();verificar();saldo=0;h++;verificar();verificar();h++;verificar();assert.equal(leituras,3);assert.equal(envios,1)}finally{Date.now=antigo}
});
