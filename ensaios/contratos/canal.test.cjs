const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const script=fs.readFileSync(__dirname+'/Contratos.js','utf8')+'\n'+fs.readFileSync(__dirname+'/Canal.js','utf8');
function ambiente(){
 let sim={hora:1,ativo:true,vinculo:true,consentir:true,estoque:8,gasto:0,limite:100,enviados:[],consultas:[],token:'dispositivo-local-ficticio',revogar:false};
 const D=class extends Date{static now(){return sim.hora*3600000}};
 const sandbox={Date:D,LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock:()=>{}})}};
 vm.createContext(sandbox);vm.runInContext(script,sandbox);
 const str=stringValue=>({stringValue}),bool=booleanValue=>({booleanValue}),num=doubleValue=>({doubleValue}),map=fields=>({mapValue:{fields}}),lista=values=>({arrayValue:{values}});
 const obra=()=>({ativo:bool(true)});
 const perfil=()=>({ativo:bool(true),obras:map(sim.vinculo?{'vila-emma':str('supervisor')}:{} )});
 const dev=()=>({uid:str('u1'),ativo:bool(!sim.revogar),emailVerificado:bool(true),consentimento:bool(sim.consentir),token:str(sim.token),expira:num(1000*3600000)});
 const docs=(id,fields)=>({documents:[{name:'documents/'+id,fields}]});
 let estado;
 sandbox.CanalPrivado=sandbox.criarCanal({projeto:'demo-testes',estadoLocal:{getProperty:()=>estado,setProperty:(_,s)=>estado=s},habilitar:()=>sim.ativo,hash:s=>require('node:crypto').createHash('sha256').update(s).digest('hex'),fetch:(url,body)=>{
 if(body){sim.enviados.push(JSON.parse(JSON.stringify(body)));return {}}
 sim.consultas.push(url);
 const path=url.split('documents/')[1].split('?')[0];
 if(path==='obras')return docs('vila-emma',obra());
 if(path==='obras/vila-emma')return {fields:obra()};
 if(path==='controle/saldo_nf')return {fields:{dados:map({contratos:lista([map({id:str('bloco-privado'),valorInicial:num(sim.limite)})]),aditivos:lista([]),nfs:lista([map({contratoId:str('bloco-privado'),valor:num(sim.gasto)}),map({materialId:str('item'),quantidade:num(sim.estoque)})])})}};
 if(path==='acessos')return docs('u1',perfil());
 if(path==='acessos/u1')return {fields:perfil()};
 if(path==='acessos/u1/aparelhos')return docs('sim',dev());
 if(path==='acessos/u1/aparelhos/sim')return {fields:dev()};
 throw Error('Acesso fora do escopo');
 }});
 sim.ciclo=()=>sandbox.consultarObrasAtivas();
 return sim;
}
test('Uma consulta por hora sem envio repetido e nada de estoque ou RS na tela bloqueada',()=>{
 const e=ambiente();for(const n of [0,41,50,50,51,60,80,85,100,102]){e.hora++;e.estoque=15+n;e.gasto=n;e.ciclo();e.ciclo()}
 assert.equal(e.enviados.length,5);assert.equal(e.consultas.filter(c=>c.includes('controle/saldo_nf')).length,10);
 assert.equal(e.enviados.at(-1).message.notification.title,'Saldo esgotado');
 assert(!/bloco-privado|vila-emma|R\$|fornecedor|materialId/.test(JSON.stringify(e.enviados)));
 assert(e.consultas.every(x=>!x.includes('materiais')));
});
test('Sem adesão, sem vínculo ou revogado não recebe',()=>{
 for(const k of ['vinculo','consentir','revogar']){const e=ambiente();e.ciclo();e[k]=!e[k];e.hora++;e.gasto=100;e.ciclo();assert.equal(e.enviados.length,0)}
});
test('Desativado não faz acesso externo',()=>{const e=ambiente();e.ativo=false;e.ciclo();assert.equal(e.consultas.length,0)});
test('Passar de 100% a um saldo negativo notifica uma única vez',()=>{const e=ambiente();e.ciclo();e.hora++;e.gasto=108;e.ciclo();assert.equal(e.enviados.length,1);assert.equal(e.enviados[0].message.notification.title,'Saldo esgotado')});
