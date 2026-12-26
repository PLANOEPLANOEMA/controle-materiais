// Somente o APK. Mesmas versões do site, sem depender de carregar scripts da rede na abertura.
const fs=require('fs'),path=require('path'),crypto=require('crypto'),es=require('esbuild'),assert=require('assert');
const www=path.resolve(process.argv[2]), pasta=path.join(www,'individual-v5'),biblioteca=path.join(__dirname,'versoes');
const ler=p=>fs.readFileSync(p,'utf8'),gravar=(f,t)=>fs.writeFileSync(f,t), alvo='chrome60';
const deps={
 'firebase-app.js':'f81c3ddd5c7894bb14902d3eac847b990559274ae9a4e279888092de6bf2ff46',
 'firebase-auth.js':'9d5bb782c889912dc68fe846405a405e3b77b3253011bfb4aaa7432ca51fda56',
 'firebase-firestore.js':'5ef9ab504f46c6167b8d5db9e81b1ece29edbf6ffc8993600b4b4bf7d9c1ea03',
 'chart.umd.min.js':'08dfa4730571b23810c34fc39c5101461ecafca56c3f92caf4850509cb158f30',
 'html2pdf.bundle.min.js':'85e6ee9ce246e3ae4424313f7e46a5ed860a28d757811de8dc9c43f306049d65'
};
const fb='https://www.gstatic.com/firebasejs/10.12.4/';
const enderecos={'chart.umd.min.js':'https://cdn.jsdelivr.net/npm/chart.js@4.4.2/dist/chart.umd.min.js','html2pdf.bundle.min.js':'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js'};
fs.mkdirSync(biblioteca,{recursive:true});
for(const [nome,sha] of Object.entries(deps)){
 const arq=path.join(biblioteca,nome);
 if(!fs.existsSync(arq))require('child_process').execFileSync('curl',['--proto','=https','--fail','-sS','--max-time','45','--retry','2',enderecos[nome]||fb+nome,'-o',arq]);
 assert.strictEqual(crypto.createHash('sha256').update(fs.readFileSync(arq)).digest('hex'),sha,nome);
}
const pacote=async(codigo,saida,dir=www)=>es.build({
 stdin:{contents:codigo,resolveDir:dir,sourcefile:'local.js'},outfile:saida,bundle:true,format:'iife',
 target:alvo,legalComments:'inline',minify:true,logLevel:'error',plugins:[{name:'sdk-local',setup(b){
  b.onResolve({filter:/^https?:/},a=>{
   const n=a.path.substring(fb.length);
   if(!a.path.startsWith(fb)||!Object.hasOwn(deps,n))throw Error('Importação externa imprevista');
   return {path:path.join(biblioteca,n)};
  });
  b.onResolve({filter:/^\..*\.js\?v=/},a=>({path:path.resolve(a.resolveDir,a.path.split('?')[0])}));
 }}]
});
function classico(s){return es.transformSync(s,{target:alvo,legalComments:'inline',minifyWhitespace:true,logLevel:'error'}).code}
function css(s){
 return s.replace(/\binset-inline:\s*0(?=[;}])/g,'left:0;right:0;inset-inline:0')
 .replace(/([;{]\s*)inset:\s*([^;{}]+)/g,(m,p,v)=>{
   const [t,r=t,b=t,l=r]=v.trim().split(/\s+/);
   return p+'top:'+t+';right:'+r+';bottom:'+b+';left:'+l+';inset:'+v;
 }).replace(/([\w-]+:[^;{}]*?\d+dvh[^;{}]*)(?=[;}])/g,m=>m.replaceAll('dvh','vh')+';'+m);
}
async function gerar(){
 let html=ler(path.join(www,'obra.html'));
 const p=n=>path.join(pasta,n);
 const apoio=ler(path.join(__dirname,'apoio.js'));
 await pacote(apoio,p('apoio.js'),__dirname);
 const scripts=[...html.matchAll(/<script( type="module")?>([\s\S]*?)<\/script>/g)];assert.strictEqual(scripts.length,3);
 assert(scripts[0][1]&&!scripts[1][1]&&!scripts[2][1]);
 await pacote(scripts[0][2],p('servicos.js'));
 for(let i=0;i<3;i++){
  const nome=['servicos','materiais','menu'][i]+'.js';
  if(i)gravar(p(nome),classico(scripts[i][2]));
  html=html.replace(scripts[i][0],'<script '+(i?'':'defer ')+'src="./individual-v5/'+nome+'"></script>');
 }
 for(const n of ['obra43','etiquetas','validade','lotes','aditivos','mobile','eventos','campo','painel','relatorio','consulta','planilha']){
  const f=p(n+'.js');gravar(f,classico(ler(f)));
 }
 for(const [n,url] of Object.entries(enderecos)){
  assert(html.includes('src="'+url+'"'));
  html=html.replace('src="'+url+'"','src="./individual-v5/'+n+'"');
  gravar(p(n),classico(ler(path.join(biblioteca,n))));
 }
 html=html.replace(/script-src 'self' [^;]*;/,"script-src 'self';")
  .replace('<script src="./individual-v5/chart.', '<script src="./individual-v5/apoio.js"></script><script src="./individual-v5/chart.')
  .replace(/<style>([\s\S]*?)<\/style>/g,(_,s)=>'<style>'+css(s)+'</style>');
 assert(!/<script[^>]*src="https?:|<script>|unsafe-eval/.test(html));
 gravar(path.join(www,'obra.html'),html);
 for(const n of ['mobile','campo','painel']){
  const f=p(n+'.css');gravar(f,css(ler(f))+(n==='mobile'?'\n'+ler(path.join(__dirname,'entrada.css')):''));
 }
 const ini=path.join(www,'inicio.css');
 gravar(ini,ler(ini)+'\n@supports not (width:min(400px,100%)){.topo,main{width:calc(100% - 36px);max-width:510px}.topo{padding:24px 6px 56px}.sub{margin:24px 0 6px}h1{font-size:2rem}} nav{grid-row-gap:12px}nav a,.novo{gap:0}nav svg,.novo svg{margin-right:12px}nav a span{min-width:0}\n');
 // Conserva o login fiscal independente. A resolução de versões segue o mesmo SDK local.
 const fiscal=path.join(www,'controladoria'),pag=path.join(fiscal,'index.html');
 await pacote("import './assets/index-BAt7rpWC.js'",path.join(fiscal,'abertura.js'),fiscal);
 gravar(pag,ler(pag).replace(/<script type="module" crossorigin src="[^"]+"><\/script>/,'<script src="/individual-v5/apoio.js"></script><script defer src="./abertura.js"></script>'));
}
gerar().catch(e=>{console.error(e.message.slice(0,340));process.exit(1)});
