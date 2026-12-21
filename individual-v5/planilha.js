// Planilha operacional sem macros, criada no próprio dispositivo.
((root)=>{
'use strict';
const modelo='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';
const enc=new TextEncoder();
const tabela=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=(n>>>1)^((n&1)?0xedb88320:0);return n});
const crc=b=>{let n=-1;for(const v of b)n=tabela[(n^v)&255]^(n>>>8);return (n^-1)>>>0};
const u16=x=>[x&255,(x>>>8)&255],u32=x=>[...u16(x),...u16(x>>>16)];
const juntar=partes=>{const out=new Uint8Array(partes.reduce((n,a)=>n+a.length,0));let i=0;for(const a of partes){out.set(a,i);i+=a.length}return out};
const decode=v=>Uint8Array.from(atob(v),c=>c.charCodeAt(0));
const xml=t=>String(t??'').replace(/[\x00-\x1F\uFFFE\uFFFF]/g,' ').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
function zip(partes){
 const locais=[],central=[];let base=0,tam=0,num=0;
 for(const [key,modelo] of Object.entries(partes)){
   const nome=enc.encode(key);
   const dados=enc.encode(modelo);
   const comum=[20,0,0,8,0,0,0,0,33,0,...u32(crc(dados)),...u32(dados.length),...u32(dados.length),...u16(nome.length),0,0];
   locais.push([80,75,3,4,...comum],nome,dados);
   central.push([80,75,1,2,20,0,...comum,0,0,0,0,0,0,0,0,0,0,...u32(base)],nome);
   base+=30+nome.length+dados.length;tam+=46+nome.length;num++;
 }
 return juntar([...locais,...central,[80,75,5,6,0,0,0,0,...u16(num),...u16(num),...u32(tam),...u32(base),0,0]]);
}
function dadosObra(o) {
 const {calcular,br}=globalThis.RelatorioObra;
 const {mat,mov}=calcular(o);
 const vazio=v=>typeof v==='string'&&v.trim()?v:'Não informado';
 const dj=v=>{const d=br(v); if(d==='—')return null;return Date.parse(d.split('/').reverse().join('-')+'T00:00:00Z')/86400000+25569};
 const hora=v=>{if(!v)return null;const str=/T.*(?:Z|[+-]\d\d:?\d\d)$/i.test(v)&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleTimeString('pt-BR',{timeZone:'America/Sao_Paulo',hourCycle:'h23'}):v;
 const m=String(str).match(/(?:^|T| )(\d\d?):(\d\d)(?::(\d\d))?/);return m&&+m[1]<24&&+m[2]<60?(+m[1]*3600+ +m[2]*60+(+m[3]||0))/86400:null};
 const data=dh=>dj(dh);
 const meta=[
 ['Equipamentos','equipamentos','Equipamento|Locadora|Locação|Situação',[40,32,18,33],'Sem empréstimo vinculado',['Sem empréstimo vinculado'],'Confirme a disponibilidade física antes de liberar um equipamento.','ttdt',o.equipamentos.map(e=>[vazio(e.nome),vazio(e.locadora),data(e.data),o.ausentes.includes('emprestados')?'Sem informação':e.situacao])],
 ['Empréstimos','emprestados','Equipamento|Entrega|Horário|Situação',[42,22,20,32],'Em uso',['Em uso'],'Cada linha representa um item em uso na data da consulta.','tdht',o.emprestados.map(e=>[vazio(e.nome),data(e.data),hora(e.horario),'Em uso'])],
 ['Romaneios','romaneios','Material|Empresa|Data|Horário|Quantidade|Situação',[41,33,17,14,17,19],'Abertos ou parciais',['Em Aberto','Parcial'],'Filtre a situação por Em Aberto ou Parcial para localizar pendências.','ttdhnt',o.romaneios.map(e=>[vazio(e.material),vazio(e.empresa),data(e.data),hora(e.horario),e.quantidade,e.status]).sort((a,b)=>Number(['Parcial','Em Aberto'].includes(b[5]))-Number(['Parcial','Em Aberto'].includes(a[5]))||(b[2]||0)-(a[2]||0))],
 ['Estoque','materiais','Material|Unidade|Saldo|Mínimo|Situação',[49,21,18,16,25],'No mínimo ou em risco',['Sem saldo','Abaixo do mínimo','No mínimo','Cobertura curta'],'Sem referência indica que faltam dados para avaliar o saldo. Mínimo em branco indica ausência de valor.','ttnnt',mat.map(m=>[vazio(m.nome)+(m.validade||[]).map(l=>'\nLote '+l.codigo+' · '+l.validade.split('-').reverse().join('/')+' · '+l.saldo+' · '+l.status).join(''),m.unidade||'Não informada',m.quantidade,m.minimo,m.status])],
 ['Movimentações','movimentos','Material|Data|Horário|Quantidade|Tipo',[49,20,15,20,20],'Saídas',['Saída'],'Filtre por material, data e tipo. A quantidade corresponde ao lançamento original.','tdhnt',mov.map(m=>[vazio(m.materialNome||o.materiais[m.indice]?.nome),data(m.dataHora),hora(m.dataHora),m.quantidade,({entrada:'Entrada',saida:'Saída','saída':'Saída',estorno:'Estorno',ajuste:'Ajuste'})[String(m.tipo).toLowerCase()]||vazio(m.tipo)])],
 ['Contratos','contratos','Contrato|Fornecedor|Início|Situação',[40,36,18,25],'Sem apuração',['Sem apuração'],'Sem apuração indica que faltam dados vinculados para avaliar o contrato.','ttdt',o.contratos.map(c=>[vazio(c.nome),vazio(c.fornecedor),data(c.data),c.situacao||'Sem apuração'])],
 ['Saldos por NF','saldos','Contrato|Unidade|Vigente|Lançado|Saldo|Situação',[38,20,18,17,18,20],'Em alerta',['Crítico','Excedido','Esgotado','Atenção'],'Valores em reais após aditivos. Registros antigos não confirmados mantêm a unidade anterior.','ttnnnt',o.saldos.map(m=>[vazio(m.nome),m.unidade||'Não informada',m.contrato,m.usado,m.saldo,m.status])]
 ];
 return meta.map(([nome,k,cab,w,rotulo,criterios,nota,types,rows])=>({nome,k,cab:cab.split('|'),w,rotulo,criterios,nota,types,rows,ausente:o.ausentes.includes(k)}));
}

const coluna=i=>String.fromCharCode(i+66);
const maxLinhas=(v,w)=>{let n=1,usado=0;for(const c of String(v)){const z=/[WM@%]/.test(c)?1.55:/[A-Z]/.test(c)?1.15:1;if(usado+z>w*.87){n++;usado=0}usado+=z}return n};
function cache(s,ref,v,end){
 const rx=new RegExp('(<x:c r="'+ref+'"[^>]+>)(<x:f>[^<]+</x:f>)<x:v>[^<]*</x:v></x:c>');
 if(!rx.test(s))throw Error('Modelo de cálculo indisponível.');
 return s.replace(rx,(_,tag,fx)=>v==null?tag.replace('t="n"','t="str"')+'<x:v>Sem dados</x:v></x:c>':tag+fx.replace(/:([A-Z])10\b/g,(_,c)=>':'+c+end)+'<x:v>'+v+'</x:v></x:c>');
}
function links(s,list){
 const ls=list.map(([ref,n])=>'<x:hyperlink ref="'+ref+'" location="&apos;'+n+'&apos;!B2"/>').join('');
 return s.replace('<x:pageMargins',()=>'<x:hyperlinks>'+ls+'</x:hyperlinks><x:pageMargins');
}
function montarAbas(partes,o){
 const abas=dadosObra(o);
 const chave='xl/worksheets/sheet1.xml';
 const branding='Plano&Plano     '+(o.nome||'Obra')+' ('+(o.codigo||o.id)+')';
 const stamp=new Date(o.horaResumo||o.horaConsulta).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'});
 const fonte='Controle de Materiais     '+(o.copia?'Cópia de ':o.horaResumo?'Resumo atualizado em ':'Consulta em ')+stamp+' (Brasília)';
 const tema=s=>s.replace(/\{\{(titulo|fonte)\}\}/g,(_,k)=>xml(k==='titulo'?branding:fonte));
 let resumo=links(tema(partes[chave]),abas.map((a,i)=>['B'+(9+i),a.nome]));
 abas.forEach((a,i)=>{
  const folha='xl/worksheets/sheet'+(i+2)+'.xml',tabela='xl/tables/table'+(i+1)+'.xml';
  const n=a.rows.length,end=8+Math.max(n,1);
  if(end>1048576)throw Error('Limite de linhas do Excel.');
  const qtd=a.ausente?null:n;
  const select=a.ausente?null:a.rows.filter(l=>a.criterios.includes(l.at(-1))).length;
  const nota=a.ausente?'Módulo indisponível na origem. Atualize o painel antes de consultar.':n?a.nota:i===1?'Nenhum empréstimo em uso na data da consulta.':'Não há registros neste módulo.';
  for(const c of ['C','D','F'])resumo=cache(resumo,c+(9+i),c==='F'?select:qtd,end);
  let s=tema(partes[folha]).replace('{{nota'+i+'}}',()=>xml(nota));
  s=cache(cache(s,'C7',qtd,end),'E7',qtd,end);
  const estilos=[9,10].map(k=>Array.from(s.match(new RegExp('<x:row r="'+k+'"[^>]*>.*?</x:row>'))[0].matchAll(/<x:c r="[A-Z]\d+" s="(\d+)"/g),m=>m[1]));
  s=s.replace(/<x:row r="(?:9|1[0-5])"[^>]*>.*?<\/x:row>/g,'');
  s=s.replace(/sqref="([A-Z])9:[A-Z]10"/g,(_,c)=>'sqref="'+c+'9:'+c+end+'"');
  partes[tabela]=partes[tabela].replace(/ref="B8:([A-Z])10"/g,(_,col)=>'ref="B8:'+col+end+'"');
  const lines=(a.rows.length?a.rows:[a.cab.map(()=>null)]).map((linha,r)=>{
   const num=r+9;
   let h=1;
   const conteudo=linha.map((v,j)=>{
    const prefix='<x:c r="'+coluna(j)+num+'" s="'+estilos[r%2][j]+'"';
    if(v==null)return prefix+'/>';
    if(typeof v==='number'&&Number.isFinite(v))return prefix+' t="n"><x:v>'+v+'</x:v></x:c>';
    h=Math.max(h,maxLinhas(v,a.w[j]));
    return prefix+' t="inlineStr"><x:is><x:t xml:space="preserve">'+xml(v)+'</x:t></x:is></x:c>';
   }).join('');
   return '<x:row r="'+num+'" ht="'+Math.min(405,h===1?14:15*(h+1))+'" customHeight="1">'+conteudo+'</x:row>';
  }).join('');
  s=links(s,[['C3','Painel']]);
  partes[folha]=s.replace('</x:sheetData>',()=>lines+'</x:sheetData>');
 });
 partes[chave]=resumo;
 return partes;
}
async function gerar(o){
 if(!o?.ativo||o.pendenteResumo)throw Error('Atualize a obra.');
 const fluxo=new Blob([decode(modelo)]).stream().pipeThrough(new DecompressionStream('gzip'));
 const partes=await new Response(fluxo).json();
 return zip(montarAbas(partes,o));
}
root.PlanilhaObra=Object.freeze({gerar});
})(globalThis);
