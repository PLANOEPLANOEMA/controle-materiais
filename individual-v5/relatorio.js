(function(root){'use strict';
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
async function baixar(o,valida){
 if(!valida())throw Error();
 const file=await root.PlanilhaObra.gerar(o),nome='Relatorio-'+String(o.codigo||o.id).replace(/[^a-z0-9_-]/gi,'-').slice(0,54)+'-'+br(o.horaResumo||o.horaConsulta).replaceAll('/','-')+'.xlsx';
 if(!valida())throw Error();
 if(root.Capacitor?.isNativePlatform?.()){
   const plugin=root.Capacitor.Plugins?.RelatorioPDF||root.Capacitor.registerPlugin('RelatorioPDF');
   let raw='';for(let i=0;i<file.length;i+=16384)raw+=String.fromCharCode(...file.subarray(i,i+16384));
   if(!valida())throw Error();
   return plugin.salvar({nome,base64:btoa(raw)});
 }
 const url=URL.createObjectURL(new Blob([file],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}));
 try{const a=document.createElement('a');a.href=url;a.download=nome;document.body.append(a);a.click();a.remove()}
 finally{setTimeout(()=>URL.revokeObjectURL(url),60000)}
}
const api=Object.freeze({baixar,calcular,simples,br,qtd,urgente});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.RelatorioObra=api;
})(globalThis);
