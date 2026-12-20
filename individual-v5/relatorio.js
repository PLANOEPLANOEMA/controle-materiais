// PDF vetorial, sem tráfego de dados para serviços externos. Coordenadas em pontos A4.
(function(root){
'use strict';
const navy='112B4A',ink='193856',gray='526980',blue='1765AC',aqua='007E77',rose='B32D4A',orange='AA570C',light='EFF5FA',line='DCE6EF',white='FFFFFF';
const widths=[[761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584,761,556,761,222,556,333,1000,556,556,333,1000,667,333,1000,761,611,761,761,222,222,333,333,350,556,1000,333,1000,500,333,944,761,500,667,278,333,556,556,556,556,260,556,333,737,370,556,584,333,737,333,400,584,333,333,333,556,537,278,333,333,365,556,834,834,834,611,667,667,667,667,667,667,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,500,556,556,556,556,278,278,278,278,556,556,556,556,556,556,556,584,611,556,556,556,556,500,556,500],[761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,761,278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584,761,556,761,278,556,500,1000,556,556,333,1000,667,333,1000,761,611,761,761,278,278,500,500,350,556,1000,333,1000,556,333,944,761,500,667,278,333,556,556,556,556,280,556,333,737,370,556,584,333,737,333,400,584,333,333,333,611,556,278,333,333,365,556,834,834,834,611,722,722,722,722,722,722,1000,722,667,667,667,667,278,278,278,278,722,722,778,778,778,778,778,584,778,722,722,722,722,667,667,611,556,556,556,556,556,556,889,556,556,556,556,556,278,278,278,278,611,611,611,611,611,611,611,584,611,611,611,611,611,556,611,556]],logo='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';
const enc=new Map(Array.from("\u0000\u0001\u0002\u0003\u0004\u0005\u0006\u0007\b\t\n\u000b\f\r\u000e\u000f\u0010\u0011\u0012\u0013\u0014\u0015\u0016\u0017\u0018\u0019\u001a\u001b\u001c\u001d\u001e\u001f !\"#$%&'()*+,-./0123456789:;<=>?@ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`abcdefghijklmnopqrstuvwxyz{|}~\u007f\u20ac\ufffd\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\ufffd\u017d\ufffd\ufffd\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\ufffd\u017e\u0178\u00a0\u00a1\u00a2\u00a3\u00a4\u00a5\u00a6\u00a7\u00a8\u00a9\u00aa\u00ab\u00ac\u00ad\u00ae\u00af\u00b0\u00b1\u00b2\u00b3\u00b4\u00b5\u00b6\u00b7\u00b8\u00b9\u00ba\u00bb\u00bc\u00bd\u00be\u00bf\u00c0\u00c1\u00c2\u00c3\u00c4\u00c5\u00c6\u00c7\u00c8\u00c9\u00ca\u00cb\u00cc\u00cd\u00ce\u00cf\u00d0\u00d1\u00d2\u00d3\u00d4\u00d5\u00d6\u00d7\u00d8\u00d9\u00da\u00db\u00dc\u00dd\u00de\u00df\u00e0\u00e1\u00e2\u00e3\u00e4\u00e5\u00e6\u00e7\u00e8\u00e9\u00ea\u00eb\u00ec\u00ed\u00ee\u00ef\u00f0\u00f1\u00f2\u00f3\u00f4\u00f5\u00f6\u00f7\u00f8\u00f9\u00fa\u00fb\u00fc\u00fd\u00fe\u00ff",(c,i)=>[c,i]));
const clean=s=>String(s??'').normalize('NFC').replace(/[\u0000-\u001f\u007f\s]+/g,' ').trim()||'—';
const codes=t=>Array.from(t,c=>enc.get(c)??63);
const hex=n=>n.toString(16).padStart(2,'0');
const width=(t,size,b)=>codes(t).reduce((w,n)=>w+widths[+!!b][n],0)*size/1000;
const fix=n=>Number(n.toFixed(2)),rgb=c=>c.match(/../g).map(x=>(parseInt(x,16)/255).toFixed(3)).join(' ');
function pdf(){
 const pages=[];
 let page;
 const add=()=>{page=[];pages.push(page)};
 const rect=(x,y,w,h,c)=>{page.push(rgb(c)+' rg '+[x,842-y-h,w,h].map(fix).join(' ')+' re f\n')};
 function text(x,y,value,size=10,c=ink,b=false,max=520,right=false){
   let t=clean(value);
   if(width(t,size,b)>max){
     let n=t.length;
     while(n>0&&width(t.slice(0,n)+'…',size,b)>max)n--;
     t=t.slice(0,n)+'…';
   }
   if(right)x-=width(t,size,b);
   page.push(`BT /${b?'B':'R'} ${size} Tf ${rgb(c)} rg ${fix(x)} ${fix(842-y)} Td <${codes(t).map(hex).join('')}> Tj ET\n`);
 }
 function wrap(s,w,size,b){
   const linhas=[];let q='';
   for(const palavra of clean(s).split(' ')){
     if(q&&width(q+' '+palavra,size,b)>w){linhas.push(q);q=''}
     if(q)q+=' ';
     for(const c of palavra){
       if(width(q+c,size,b)>w){linhas.push(q);q=''}
       q+=c;
     }
   }
   return linhas.concat(q);
 }
 const stream=(s,extra='')=>'<< '+extra+' /Length '+s.length+' >>\nstream\n'+s+'\nendstream';
 function finish(footer){
   const media=Array.from(atob(logo),x=>hex(x.charCodeAt(0))).join('')+'>';
   const objs=['<< /Type /Catalog /Pages 2 0 R >>','',
    ...['Helvetica','Helvetica-Bold'].map(s=>'<< /Type /Font /Subtype /Type1 /BaseFont /'+s+' /Encoding /WinAnsiEncoding >>'),
    stream(media,'/Type /XObject /Subtype /Image /Width 112 /Height 112 /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter [/ASCIIHexDecode /FlateDecode]')];
   const kids=[];
   pages.forEach((p,i)=>{
     page=p;footer(i+1,pages.length);kids.push((objs.length+1)+' 0 R');
     objs.push('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /R 3 0 R /B 4 0 R >> /XObject << /Logo 5 0 R >> >> /Contents '+(objs.length+2)+' 0 R >>',stream(p.join('')));
   });
   objs[1]='<< /Type /Pages /Count '+pages.length+' /Kids [ '+kids.join(' ')+' ] >>';
   let out='%PDF-1.4\n',ref='xref\n0 '+(objs.length+1)+'\n0000000000 65535 f \n';
   objs.forEach((o,i)=>{ref+=String(out.length).padStart(10,'0')+' 00000 n \n';out+=(i+1)+' 0 obj\n'+o+'\nendobj\n'});
   return new TextEncoder().encode(out+ref+'trailer\n<< /Size '+(objs.length+1)+' /Root 1 0 R >>\nstartxref\n'+out.length+'\n%%EOF\n');
 }
 return {add,rect,text,wrap,finish,marca:()=>page.push('q 34 0 0 34 33 789 cm /Logo Do Q\n')};
}
const dia=86400000,fmt=new Intl.NumberFormat('pt-BR',{maximumFractionDigits:6});
const qtd=x=>Number.isFinite(x)?fmt.format(x):'—';
const dataBR=new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short',hourCycle:'h23'});
const simples=x=>new Date(x*dia).toISOString().slice(0,10).split('-').reverse().join('/');
function numeroDia(x){
 if(!x)return null;
 let s=String(x).trim().replace(/^(\d\d)\/(\d\d)\/(\d{4})/,'$3-$2-$1');
 if(/^\d{4}-\d\d-\d\d(?:[ T]\d\d:\d\d(?::\d\d(?:\.\d+)?)?)?$/.test(s)){
   const t=Date.parse(s.slice(0,10)+'T00:00:00Z');
   return Number.isFinite(t)&&new Date(t).toISOString().startsWith(s.slice(0,10))?t/dia:null;
 }
 if(typeof x!=='number'&&!/^\d{4}-\d\d-\d\dT.*(?:Z|[+-]\d\d:?\d\d)$/i.test(s))return null;
 const d=new Date(x);
 return Number.isFinite(+d)?numeroDia(dataBR.format(d).slice(0,10)):null;
}
const br=x=>{const t=numeroDia(x);return t===null?'—':simples(t)};
const hora=x=>/T.*(?:Z|[+-]\d\d:?\d\d)$/i.test(x)&&Number.isFinite(Date.parse(x))?dataBR.format(new Date(x)).slice(-5):String(x).match(/[T ](\d\d:\d\d)/)?.[1]||'';
const tipo=x=>({entrada:'Entrada',saida:'Saída','saída':'Saída',estorno:'Estorno',ajuste:'Ajuste'}[String(x).toLowerCase()]||x||'Sem tipo');
const urgente=s=>['Crítico','Excedido','Esgotado','Sem saldo','No mínimo','Abaixo do mínimo'].includes(s);
function calcular(o){
 const ref=o.horaResumo||o.horaConsulta;
 if(!Number.isFinite(ref)||!o.ativo||o.pendenteResumo||!Array.isArray(o.ausentes))throw Error();
 const fim=numeroDia(ref),semanas=Array(8).fill(0),saidas=new Map();
 let semData=0,semVinculo=0;
 const mov=o.movimentos.map(m=>{
   const d=numeroDia(m.dataHora),idade=d===null?null:fim-d;
   if(d===null||idade<0)semData++;
   else{
     if(idade<56)semanas[7-Math.floor(idade/7)]++;
     if(idade<30&&tipo(m.tipo)==='Saída'){
       if(m.indice==null||!(m.quantidade>0))semVinculo++;
       else saidas.set(m.indice,(saidas.get(m.indice)||0)+m.quantidade);
     }
   }
   return {...m,d};
 }).sort((a,b)=>(b.d??-1)-(a.d??-1)||hora(b.dataHora).localeCompare(hora(a.dataHora)));
 const mat=o.materiais.map((m,i)=>{
   const q=m.quantidade,min=m.minimo,v=saidas.get(i);
   const dias=q>0&&v>0?30*q/v:null;
   const status=q==null?'Conferir saldo':q<=0?'Sem saldo':min!=null&&min>=0?
     (q<min?'Abaixo do mínimo':q===min?'No mínimo':'Acima do mínimo'):dias===null?'Sem referência':dias<=7?'Cobertura curta':'Acima de 7 dias';
   return {...m,status,dias,ordem:q!=null&&q<=0?0:urgente(status)?1:status==='Cobertura curta'?2:3};
 }).sort((a,b)=>a.ordem-b.ordem||(a.dias??Infinity)-(b.dias??Infinity)||a.nome.localeCompare(b.nome,'pt-BR'));
 const alertas=mat.filter(m=>m.ordem<3);
 return {ref,fim,semanas,mov,mat,alertas,semData,semVinculo};
}
function bytes(o,curto=false){
 const {ref,fim,semanas,mov,mat,alertas,semData,semVinculo}=calcular(o);
 const {add,rect,text,wrap,finish,marca}=pdf(),ok=k=>!o.ausentes.includes(k);
 const n=(k,v=o[k].length)=>ok(k)?qtd(v):'—';
 const codigo=o.codigo||o.id,stamp=(o.copia?'Cópia de ':o.horaResumo?'Resumo de ':'Consulta em ')+dataBR.format(ref)+' (Brasília)';
 const header=(nome,secao)=>{
   add();rect(0,0,595,72,navy);marca();
   text(79,32,'PLANO&PLANO     /     CONTROLE DE MATERIAIS',8.5,'BDD7ED',true);
   text(79,53,o.nome,16,white,true,350);text(561,42,codigo,14,white,true,116,true);
   rect(34,97,21,3,aqua);text(63,102,secao.toUpperCase(),9,aqua,true);
   text(34,133,nome,23,navy,true);text(561,131,stamp,8.7,gray,false,239,true);
 };
 const critical=o.contratos.filter(c=>urgente(c.situacao)),incertos=o.contratos.filter(c=>!c.situacao||c.situacao==='Sem apuração');
 const r=o.romaneios,pend=r.filter(a=>['Em Aberto','Parcial'].includes(a.status));
 header('Visão geral','Relatório da obra');
 const cards=[
 ['Materiais',n('materiais'),ok('materiais')?qtd(alertas.length)+' para conferir':'Indisponível',alertas.length?rose:blue],
 ['Equipamentos',n('equipamentos'),n('emprestados')+' em uso',blue],
 ['Contratos',n('contratos'),!ok('contratos')?'Indisponível':incertos.length===o.contratos.length&&incertos.length?'Sem apuração':qtd(critical.length)+' em alerta',critical.length?rose:aqua],
 ['Romaneios',n('romaneios'),n('romaneios',pend.length)+' pendentes',pend.length?orange:aqua]];
 cards.forEach(([titulo,num,sub,c],i)=>{
   const x=34+i*134;rect(x,155,125,95,light);rect(x,155,125,3,c);
   text(x+11,180,titulo,10.5,ink,true);text(x+11,213,num,25,c,true,103);text(x+11,235,sub,9,gray,false,105);
 });
 text(34,281,'Movimentações',15,navy,true);
 text(561,280,n('movimentos')+' no histórico',10,blue,true,230,true);
 text(34,299,'Registros em oito períodos de sete dias, até '+simples(fim),9.5,gray);
 const max=Math.max(1,...semanas);
 if(ok('movimentos')){
   for(let i=0;i<3;i++)rect(34,328+i*47,527,.65,line);
   semanas.forEach((v,i)=>{
     const x=50+i*66,h=v/max*93;
     if(h)rect(x,422-h,35,h,i===7?aqua:blue);
     text(x+17.5-width(qtd(v),9,true)/2,415-h,qtd(v),9,navy,true);
     text(x+6,438,simples(fim-55+i*7).slice(0,5),8.5,gray);
   });
   text(34,457,'Cada data marca o início do período.'+(semData?' Fora do gráfico por data ausente, inválida ou futura: '+semData+'.':''),8.8,gray);
 }else text(34,374,'Histórico indisponível.',11,gray);
 rect(34,478,527,1,line);text(34,505,'Situação dos romaneios',15,navy,true);
 if(ok('romaneios')&&r.length){
   let x=34;
   [['Concluídos','Concluído',aqua],['Em aberto','Em Aberto',orange],['Parciais','Parcial',blue],['Sem status','Sem status',gray]].forEach(([label,s,c],i)=>{
     const v=r.filter(a=>a.status===s).length,w=v*527/r.length;
     if(w)rect(x,521,w,13,c);x+=w;
     rect(34+i*134,551,7,7,c);text(47+i*134,558,label+'  '+qtd(v),9.5,ink,true,115);
   });
 }else text(34,543,ok('romaneios')?'Nenhum registro no módulo.':'Módulo indisponível.',10,gray);
 rect(34,581,527,1,line); const frequencia=new Map();
 for(const m of mov)if(m.indice!=null&&m.d!==null&&m.d<=fim&&m.d>fim-30&&tipo(m.tipo)==='Saída'&&m.quantidade>0)
   frequencia.set(m.indice,1+(frequencia.get(m.indice)||0));
 const destaques=alertas.length?alertas:[...frequencia].sort((a,b)=>b[1]-a[1]).map(([k,v])=>({...o.materiais[k],vezes:v}));
 text(34,610,alertas.length?'Prioridades do estoque':'Saídas mais frequentes em 30 dias',15,navy,true);
 text(561,609,n('materiais',alertas.length)+' em atenção',10,alertas.length?rose:aqua,true,180,true);
 if(!destaques.length)text(34,645,ok('materiais')?'Sem alertas ou saídas identificáveis com as referências disponíveis.':'Estoque indisponível.',10,gray);
 destaques.slice(0,4).forEach((m,i)=>{
   const y=624+i*26,c=m.vezes?aqua:m.ordem===2?orange:rose;
   rect(34,y,527,24,light);rect(34,y,3,24,c);
   text(44,y+16,m.nome,9.4,ink,true,244);
   text(407,y+16,'Saldo '+qtd(m.quantidade)+' '+m.unidade,9.4,ink,false,112,true);
   text(552,y+16,m.vezes?qtd(m.vezes)+(m.vezes===1?' saída':' saídas'):m.ordem===2?'Cobertura de até '+qtd(Math.ceil(m.dias))+' d':m.status,9.2,c,true,134,true);
 });
 text(34,750,'Prioridade para saldos zerados ou negativos e itens no mínimo ou abaixo dele. Sem mínimo, o alerta',9,gray);
 text(34,764,'estima até 7 dias de cobertura pelas saídas identificadas nos últimos 30 dias. Consulte os detalhes no painel.',9,gray);
 text(34,783,'Contratos em alerta: '+(incertos.length&&incertos.length===o.contratos.length?'—':n('contratos',critical.length))+'   /   Sem apuração: '+n('contratos',incertos.length)+'   /   Saldos por NF em alerta: '+n('saldos',o.saldos.filter(a=>urgente(a.status)).length),9.4,navy,true);
 if(!curto){
 let y=0;
 function start(title,section){
   header(title,section);y=158;
 }
 function para(msg){
   for(const l of wrap(msg,520,9,false)){text(34,y+9,l,9,gray);y+=13}y+=6;
 }
 const tone=s=>urgente(s)?rose:['Regular','Concluído','Acima do mínimo','Acima de 7 dias'].includes(s)?aqua:['Atenção','Em Aberto','Parcial','Cobertura curta'].includes(s)?orange:ink;
 function table(title,key,cols,rows){
   const head=()=>{
     text(34,y+13,title,13,navy,true,435);text(561,y+12,n(key,rows.length),10,blue,true,75,true);y+=22;
     rect(34,y,527,21,navy);let x=34;
     for(const [t,w,a] of cols){text(x+(a===1?w-6:6),y+14,t,8.4,white,true,w-12,a===1);x+=w}y+=21;
   };
   if(y>680)start(title,'Detalhamento');
   head();
   if(!ok(key)||!rows.length){text(40,y+16,ok(key)?'Nenhum registro.':'Dados indisponíveis na origem.',9.5,gray);y+=25}
   else rows.forEach((row,i)=>{
     const cells=row.map((s,k)=>wrap(s,cols[k][1]-12,8.7,cols[k][2]===2)),h=9+Math.max(...cells.map(c=>c.length))*10.6;
     if(y+h>788){start('Detalhamento',title);head()}
     if(i%2===0)rect(34,y,527,h,light);
     let x=34;
     cells.forEach((cell,k)=>{
       const [,w,a]=cols[k];
       cell.forEach((v,l)=>text(x+(a===1?w-6:6),y+13+l*10.6,v,8.7,a===2?tone(row[k]):ink,a===2,w-11,a===1));
       x+=w;
     });
     y+=h;
   });
   rect(34,y,527,.6,line);y+=21;
 }
 start('Contratos e saldos','Compromissos da obra');
 para('O alerta compara o saldo com o limite de cada contrato. Sem valor inicial, limite válido ou notas financeiras vinculadas suficientes, a situação fica sem apuração. As quantidades por NF têm controle separado.');
 const rank=s=>urgente(s)?0:s==='Regular'?2:1;
 table('Contratos','contratos',[['Contrato',172],['Fornecedor',177],['Início',66],['Situação',112,2]],
  [...o.contratos].sort((a,b)=>rank(a.situacao)-rank(b.situacao)).map(c=>[c.nome,c.fornecedor,br(c.data),c.situacao||'Sem apuração']));
 table('Quantidades por nota fiscal','saldos',[['Material',153],['Un.',46],['Contrato',77,1],['Usado',64,1],['Saldo',73,1],['Situação',114,2]],
  [...o.saldos].sort((a,b)=>rank(a.status)-rank(b.status)).map(s=>[s.nome,s.unidade,qtd(s.contrato),qtd(s.usado),qtd(s.saldo),s.status]));
 if(y>681)start('Conferências','Qualidade dos dados');
 para('Aditivos registrados: '+n('contratos',o.aditivos)+'. Os alertas de saldo usam a margem cadastrada por material. “Atenção” indica saldo de até 1,5 vez a margem. O relatório omite valores financeiros.');
 if(o.ausentes.length)para('Dados indisponíveis: '+o.ausentes.join(', ')+'. As contagens desses módulos aparecem com um traço.');
 start('Equipamentos','Locação e empréstimos');
 para('A lista de locação mostra os cadastros da obra. O vínculo de uso corresponde a um empréstimo com status “Em uso”. O cadastro por si só não confirma a vigência da locação.');
 table('Equipamentos em locação','equipamentos',[['Equipamento',156],['Locadora',143],['Locação',71],['Vínculo',157,2]],o.equipamentos.map(e=>[e.nome,e.locadora,br(e.data),ok('emprestados')?e.situacao:'Indisponível']));
 table('Empréstimos em uso','emprestados',[['Equipamento',342],['Data',100],['Hora',85]],o.emprestados.map(e=>[e.nome,br(e.data),e.horario]));
 if(y>733)start('Conferências','Equipamentos');
 if(ok('emprestados'))para('Itens sem situação reconhecida: '+qtd(o.semEstado)+'. Vínculos em uso repetidos para o mesmo equipamento: '+qtd(o.conflitos)+'.');
 const romcols=[['Data',64],['Hora',45],['Empresa',129],['Material',153],['Qtd.',62,1],['Status',74,2]];
 const rom=a=>[br(a.data),a.horario,a.empresa,a.material,qtd(a.quantidade),a.status];
 table('Romaneios em aberto ou parciais','romaneios',romcols,pend.map(rom));
 start('Romaneios','Gerenciar registros');
 table('Todos os registros','romaneios',romcols,[...r].sort((a,b)=>(numeroDia(b.data)??-1)-(numeroDia(a.data)??-1)).map(rom));
 start('Estoque de materiais','Inventário');
 para('Cobertura em dias = saldo atual dividido pela média diária das saídas dos últimos 30 dias. O cálculo depende de vínculo único com o material e quantidade positiva. Saídas sem essas condições: '+n('movimentos',semVinculo)+'.');
 table('Posição por material','materiais',[['Material',217],['Un.',43],['Saldo',69,1],['Mínimo',62,1],['Dias',43,1],['Situação',93,2]],
   mat.map(m=>[m.nome,m.unidade,qtd(m.quantidade),qtd(m.minimo),m.dias==null?'—':m.dias<.1?'< 0,1':qtd(Math.round(m.dias*10)/10),m.status]));
 start('Movimentações','Histórico');
 para('Ordem da mais recente para a mais antiga. Horários com fuso são convertidos para Brasília. Registros sem tipo permanecem sem classificação.');
 table('Registros de materiais','movimentos',[['Data',70],['Hora',45],['Material',239],['Tipo',93],['Qtd.',80,1]],mov.map(m=>[br(m.dataHora),hora(m.dataHora),m.materialNome||o.materiais[m.indice]?.nome,tipo(m.tipo),qtd(m.quantidade)]));
 }
 return finish((i,total)=>{
   rect(34,801,527,.7,line);text(34,819,'USO INTERNO    /    '+codigo,8.5,navy,true,150);
   text(201,819,stamp,8.4,gray,false,258);text(561,819,i+'   /   '+total,9.2,blue,true,88,true);
 });
}
async function baixar(o,valida,formato='pdf'){
 if(!valida())throw Error();
 const ppt=formato==='pptx';
 const file=ppt?await root.ApresentacaoObra.gerar(o):bytes(o,formato==='resumo'),nome='Relatorio-'+(formato==='resumo'?'Resumo-':'')+String(o.codigo||o.id).replace(/[^a-z0-9_-]/gi,'-')+'-'+br(o.horaResumo||o.horaConsulta).replaceAll('/','-')+(ppt?'.pptx':'.pdf');
 if(!valida())throw Error();
 if(root.Capacitor?.isNativePlatform?.()){
   const plugin=root.Capacitor.Plugins?.RelatorioPDF||root.Capacitor.registerPlugin('RelatorioPDF');
   let raw='';for(let i=0;i<file.length;i+=16384)raw+=String.fromCharCode(...file.subarray(i,i+16384));
   if(!valida())throw Error();
   return plugin.salvar({nome,base64:btoa(raw)});
 }
 const url=URL.createObjectURL(new Blob([file],{type:ppt?'application/vnd.openxmlformats-officedocument.presentationml.presentation':'application/pdf'}));
 try{const a=document.createElement('a');a.href=url;a.download=nome;document.body.append(a);a.click();a.remove()}
 finally{setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
const api=Object.freeze({bytes,baixar,calcular,simples,br,qtd,urgente});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RelatorioObra=api;
})(globalThis);
