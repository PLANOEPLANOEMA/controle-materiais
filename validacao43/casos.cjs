const {strict:a}=require("node:assert"),fs=require("fs"),vm=require("vm");
const src=f=>fs.readFileSync('../individual-v5/'+f+'.js','utf8');
const code=src('firebase-controle-usuarios').split('const db = getFirestore(app);')[1].replace(/\bexport /g,'');
let s={area:'obra',obra:'vila-emma',uid:'p1',role:'admin',geral:true};
const copia=structuredClone, dados=new Map;
const gravar=(k,v)=>dados.set(k,copia(v)),get=k=>copia(dados.get(k));
const ctx={window:{},db:{},atual:()=>s,doc:(_, ...args)=>args.join('/'),serverTimestamp:()=>123,
runTransaction:async(_,fn)=>{
 const writes=new Map;
 const r=await fn({get:async k=>({exists:()=>dados.has(k),data:()=>get(k)}),set:(k,v,o)=>writes.set(k,copia(o?.merge?{...get(k),...v}:v)),delete:k=>writes.set(k,null),update:(k,v)=>writes.set(k,{...get(k),...v})});
 for(const [k,v] of writes)if(v!==null)gravar(k,v);else dados.delete(k);return copia(r)
}};
vm.createContext(ctx);vm.runInContext(src('lotes')+'\n'+code,ctx);
const L=ctx.Lotes,lo=(codigo,saldo,validade='2098-01-01')=>({codigo,saldo,validade,recebimento:'2020-01-01',local:'P1'});
const m={id:1,nome:'Cimento',grupos:['Sacos','EPI'],quantidade:17,lotes:[lo('B',7),lo('A',5,'2097-01-01'),lo('C',5,'2021-01-01')]};
const ref='controle/materiais',mo='controle/movimentacoes',ms=[m,{id:2,nome:'Luva',quantidade:5}];
gravar(ref,{materiais:ms,updatedAt:1});gravar(mo,{movimentacoes:[]});gravar('obras/vila-emma',{ativo:true});gravar('acessos/p1',{ativo:true,geral:true});
gravar('controle/grupos_materiais',{grupos:['Sacos','EPI']});
gravar('controle/kits_materiais',{kits:[{id:'k',updatedAt:'t',itens:[{materialId:1,quantidade:7},{materialId:2,quantidade:2}]}]});
gravar('controle/equipamentos_locacao',{equipamentos:[{id:'f',nome:'Furadeira',patrimonio:'101'}]});
gravar('controle/entregas_materiais',{registros:[{nome:'Fictício',itens:[{equipamentoId:'f',status:'Em uso'}]}]});
const mat=()=>get(ref).materiais[0],pl=(n,p)=>copia(L.sugerir(mat(),n,p));
(async()=>{
 a.equal(pl(7)[0].codigo,'A');a.equal(pl(3,'B')[0].codigo,'B');a.throws(()=>pl(13));a.throws(()=>pl(1,'C'));a.throws(()=>L.aplicar(m,1,[{codigo:'A',q:2}]));
 a.throws(()=>L.conferir({...m,quantidade:18}));a.throws(()=>L.aplicar(m,2,[{codigo:'A',q:1},{codigo:'A',q:1}]));
 for(const [d,t] of [[31,'Regular'],[30,'Atenção'],[15,'Alerta'],[7,'Crítico'],[0,'Crítico'],[-1,'Vencido']])
 a.equal(L.situacao({validade:new Date(Date.UTC(2030,0,1+d)).toISOString().slice(0,10)},undefined,'2030-01-01'),t);
 console.log('OK datas, validade, soma, lote sugerido, alternativa e bloqueios');
 await ctx.renomearGrupo('Sacos','Ensacados');a.deepEqual(mat().grupos,['Ensacados','EPI']);await a.rejects(()=>ctx.renomearGrupo('EPI','ensacados'));
 const kit={id:'kit_1',destino:{...ctx.destinoKit('k','A','1'),obra:s.obra,uid:s.uid,versao:''},kitId:'k',kitUpdatedAt:'t',quantidadeKits:1,responsavel:'Teste',motivo:'Teste',dataHora:'2026-12-20T06:00:00Z',planos:[{id:1,plano:pl(7)}]};
 const {webcrypto}=require('node:crypto');
 ctx.crypto=webcrypto;
 ctx.getDocFromServer=async k=>({exists:()=>dados.has(k),data:()=>get(k)});
 a.equal(ctx.destinoKit('kit','Torre B','02º andar').chave,'kit~B~2');
 a.equal(ctx.destinoKit('kit','Torre 001','Térreo').chave,'kit~1~0');
 a.notEqual(ctx.destinoKit('kit','B','2').chave,ctx.destinoKit('kit','B','-2').chave);
 a.throws(()=>ctx.destinoKit('kit','B',''));
 const ctxOrig=s;
 const base=new Map(dados);
 s={...s,nome:'Equipe',geral:false,role:'almoxarife'};
 const loc=()=>ctx.consultarLocal('k','Torre B','2');
 const recibo={...kit,id:'baixa_x',destino:{...ctx.destinoKit('k','B','2'),uid:s.uid,obra:s.obra,versao:''}};
 await a.rejects(()=>ctx.registrarBaixaKitNaNuvem({...kit,destino:null}));
 await ctx.registrarBaixaKitNaNuvem(recibo);
 a.equal((await loc()).estado.ultima.responsavel,'Teste');
 await a.rejects(()=>ctx.registrarBaixaKitNaNuvem({...recibo,id:'outra'}),/Destino já/);
 await ctx.solicitarKit(await loc(),1,'Troca de equipamento');
 const pedido=(await loc()).estado;
 await a.rejects(()=>ctx.decidirKit(pedido,true,''));
 for(const perfil of [{geral:true},{supervisao:true}]){
  s={...s,role:'admin',...perfil};
  await a.rejects(()=>ctx.decidirKit(pedido,true,''));
 }
 s={...s,uid:'p2',role:'admin',geral:false,supervisao:false};
 await ctx.decidirKit(pedido,true,'Aprovado');
 await a.rejects(()=>ctx.decidirKit(pedido,true,''));
 const x=await loc();
 a.equal(ctx.podeRetirar(s,x.estado,1),false);
 s={...s,uid:'p1',role:'almoxarife'};
 a.equal(ctx.podeRetirar(s,x.estado,1),true);
 a.equal(ctx.podeRetirar(s,x.estado,2),false);
 // Reposição física independente da aprovação.
 await ctx.receberMaterial(1,'',9,lo('N',9),'3'.repeat(32));
 const r2={...recibo,planos:[{id:1,plano:pl(7)}],id:'baixa_y',destino:{...recibo.destino,versao:x.estado.versao}};
 await ctx.registrarBaixaKitNaNuvem(r2);
 a.ok((await ctx.registrarBaixaKitNaNuvem(r2)).duplicada);
 await a.rejects(()=>ctx.registrarBaixaKitNaNuvem({...r2,id:'baixa_z'}),/Destino já/);
 a.equal((await loc()).estado.ultima.id,'baixa_y');
 a.equal([...dados.keys()].filter(v=>v.includes('/historico/')).length,4);
 console.log('OK lote e kits com solicitante, perfis, decisão única, quantidade, reenvio e histórico');
 dados.clear();for(const [k,v] of base.entries())dados.set(k,v);s=ctxOrig;

 await ctx.registrarBaixaKitNaNuvem(kit);a.deepEqual(mat().lotes.map(l=>l.saldo),[5,0,5]);a.equal(get(ref).materiais[1].quantidade,3);
 a.ok((await ctx.registrarBaixaKitNaNuvem(kit)).duplicada);
 await a.rejects(()=>ctx.registrarBaixaKitNaNuvem({...kit,id:'kit_2'}));a.equal(mat().quantidade,10);
 await ctx.estornarBaixaKitNaNuvem('kit_1');a.deepEqual(mat().lotes,m.lotes);a.equal(get(ref).materiais[1].quantidade,5);
 await a.rejects(()=>ctx.estornarBaixaKitNaNuvem('kit_1'));a.equal(mat().quantidade,17);
 console.log('OK grupos, kit em dois lotes, reenvio, concorrência, estorno no mesmo lote');
 const ret={id:111,operacao:'ret_1',materialId:1,dataHora:'2026-12-20T06:00:00Z',quantidade:3,responsavel:'Teste',motivo:'Baixa',plano:pl(3,'B')};
 await ctx.registrarRetiradaNaNuvem(ret);a.ok((await ctx.registrarRetiradaNaNuvem(ret)).duplicada);
 a.deepEqual(mat().lotes.map(l=>l.saldo),[4,5,5]);await a.rejects(()=>ctx.registrarRetiradaNaNuvem({...ret,operacao:'ret_2',id:112,plano:null}));
 const entrada=()=>ctx.receberMaterial(1,'',4,lo('D',4),'a'.repeat(32));
 await entrada();await entrada();a.equal(mat().quantidade,18);a.equal(mat().lotes[3].saldo,4);a.deepEqual(get(mo).materiais,get(ref).materiais);
 await a.rejects(()=>ctx.receberMaterial(1,'',4,lo('D',4,'2021-01-01'),'b'.repeat(32)));
 console.log('OK retirada individual, entrada, repetição, lote vencido e duas cópias');
 a.equal((await ctx.dadosEtiqueta('M')).itens[0].quantidade,18);
 a.equal((await ctx.dadosEtiqueta('E')).movimentos[0].recebedor,'Fictício');
 for(const papel of ['engenharia','supervisor','almoxarife','admin']){
  s={...s,geral:false,role:papel==='supervisor'?'admin':papel,supervisao:papel==='supervisor'};
  gravar('acessos/p1',{ativo:true,obras:{'vila-emma':papel}});
  const info=await ctx.dadosEtiqueta('E');a.equal(!!info.movimentos[0].recebedor,papel!=='engenharia');
  a.ok(!JSON.stringify(await ctx.dadosEtiqueta('M')).includes('Teste'));
  if(papel==='engenharia')for(let fn of [()=>ctx.renomearGrupo('EPI','Proteção'),()=>ctx.registrarBaixaKitNaNuvem(kit),entrada,()=>ctx.registrarRetiradaNaNuvem(ret)])await a.rejects(fn);
  gravar('acessos/p1',{ativo:true,obras:{outra:papel}});await a.rejects(()=>ctx.dadosEtiqueta('M'));
 }
 console.log('OK consulta do empréstimo, projeção e vínculos de cinco perfis');
})().catch(e=>{console.error(e);process.exitCode=1});

