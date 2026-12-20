// Controle financeiro da obra. Não transforma quantidades de materiais em dinheiro.
(()=>{
'use strict';
const fmt=c=>(c/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'});
function numero(v){
 if(typeof v==='string'&&!/^-?\d+(\.\d{1,2})?$/.test(v.trim()))throw Error();
 if(!['string','number'].includes(typeof v)||!Number.isSafeInteger(Math.round(Number(v)*100)))throw Error();
 return Math.round(Number(v)*100);
}
const dinheiro=v=>{
 v=v.trim().replace(/^R\$\s*/,'');
 if(!/^(?:\d+|\d{1,3}(?:\.\d{3})+)(?:,\d{1,2})?$/.test(v))return 0;
 const n=numero(v.replace(/\./g,'').replace(',','.'));
 return n>0&&n<=999999999999?n:0;
};
const hoje=()=>{const t=new Date();return new Date(+t-t.getTimezoneOffset()*60000).toISOString().slice(0,10)};
const data=s=>/^\d{4}-\d\d-\d\d$/.test(s||'')?s.split('-').reverse().join('/'):'Data não informada';
function botao(){
 const sec=document.querySelector('#saldo-nf');
 if(!sec||sec.querySelector('#historicoRS')||!document.body.classList.contains('autorizado')||window.acessoSeguro?.atual()?.role!=='admin')return;
 const b=document.createElement('button');b.type='button';b.id='historicoRS';b.className='btn btn-primary';b.textContent='Contratos e aditivos';
 b.onclick=()=>abrir();sec.querySelector('.btn-group').prepend(b);
}
function abrir(inicial=null){
 if(document.getElementById('aditivosRS')||window.acessoSeguro?.atual()?.role!=='admin')return;
 const d=document.createElement('dialog');d.id='aditivosRS';d.setAttribute('aria-labelledby','tituloRS');
 d.innerHTML=`<div class="cabRS"><div><small>Controle de contratos</small><h2 id="tituloRS">Aditivos</h2></div><button type="button" id="sairRS" aria-label="Fechar">×</button></div>
 <div class="conteudoRS"><div id="mensagemRS" role="status"></div><button id="relerRS" hidden>Atualizar contratos</button>
 <div id="edicaoRS" hidden><label>Contrato existente<select id="escolherRS"></select></label>
 <div class="valoresRS"><div>Valor inicial<strong id="inicialRS"></strong></div><div>Valor vigente<strong id="vigenteRS"></strong></div></div>
 <button id="incluirRS">+ Registrar aditivo</button>
 <form hidden><h3>Acréscimo ao contrato</h3>
 <label>Referência da RS<input name="rs" maxlength="48" placeholder="Número ou código da RS" required autocomplete="off"></label>
 <label>Data do aditivo<input name="dia" type="date" required></label>
 <label>Acréscimo (R$)<input name="valor" type="text" inputmode="decimal" placeholder="0,00" maxlength="19" required></label>
 <label>Motivo<textarea name="motivo" required minlength="3" maxlength="500" rows="3" placeholder="Descreva a alteração e o motivo do acréscimo"></textarea></label>
 <output id="previsaoRS"></output><p id="erroRS" role="alert"></p>
 <div class="botoesRS"><button type="button" id="cancelarRS">Cancelar</button><button type="submit">Revisar aditivo</button></div></form>
 <h3>Histórico de aditivos</h3><div id="listaRS"></div></div></div>`;
 document.body.append(d);
 const q=s=>d.querySelector(s),sel=q('select'),form=q('form'),msg=q('#mensagemRS'),erro=q('#erroRS'),lista=q('#listaRS'),f=form.elements;
 let dados,indice,total,c,vez=0,ocupado=false,revisando=false;
 const linha=(pai,tag,txt)=>{const el=document.createElement(tag);el.textContent=txt;pai.append(el);return el};
 const travar=v=>{ocupado=v;for(const el of d.querySelectorAll('input,select,textarea,button'))el.disabled=v};
 q('#sairRS').onclick=()=>d.close();d.oncancel=e=>{if(ocupado)e.preventDefault()};d.onclose=()=>{vez++;d.remove()};
 function restaurar(){revisando=false;erro.textContent='';form.querySelector('[type=submit]').textContent='Revisar aditivo'}
 function fechar(){form.reset();form.hidden=true;sel.disabled=false;q('#incluirRS').hidden=false;restaurar()}
 function mostrar(){
   fechar();const v=++vez;const atual=dados.linhas[sel.selectedIndex];indice=atual.i;c=atual.c;lista.replaceChildren();
   q('#incluirRS').disabled=true;
   q('#inicialRS').textContent=q('#vigenteRS').textContent='A conferir';
   q('#incluirRS').hidden=atual.legado;
   if(atual.legado){
     const b=linha(lista,'button','Confirmar valor inicial');b.className='btn btn-primary';
     msg.textContent='Confirme uma vez o valor em reais para utilizar as notas já lançadas e registrar aditivos.';
     b.onclick=()=>{d.close();window.appSaldoNF.abrirModalMaterial(atual.k);window.appSaldoNF.voltarRS=true};
     return;
   }
   try{
    if(c.id==null||!String(c.id).trim()||dados.contratos.filter(x=>String(x.id)===String(c.id)).length!==1||
       dados.aditivos.some(a=>a.contratoId==null||!String(a.contratoId).trim()))throw Error();
    total=numero(c.valorInicial);if(total<=0)throw Error();
    q('#inicialRS').textContent=fmt(total);
    const seq=dados.aditivos.filter(a=>String(a.contratoId)===String(c.id));
    for(const a of seq){
      const antes=total;total+=numero(a.valor);if(!Number.isSafeInteger(total))throw Error();
      const item=document.createElement('article');lista.prepend(item);
      const cab=linha(item,'strong',fmt(numero(a.valor)));
      linha(item,'div',fmt(antes)+' → '+fmt(total));
      const detalhe=linha(item,'small',data(a.data)+' · '+(a.motivo||a.descricao||'Registro anterior'));
      if(/^rs_[0-9]+_[A-Z0-9._-]{1,48}$/.test(a.id)){
        detalhe.textContent='Consultando registro…';
        window.aditivosObra.historico(a).then(x=>{
         if(vez!==v)return;
         cab.textContent='RS '+x.rs+'  ·  + '+fmt(x.centavos);
         detalhe.textContent=data(x.data)+' · '+x.autor+(x.quando?.toDate?' · Registrado em '+x.quando.toDate().toLocaleString('pt-BR'):'');
         linha(item,'p',x.motivo);
        }).catch(()=>{detalhe.textContent='Histórico indisponível. Reabra o contrato.'});
      }
    }
    if(!seq.length)linha(lista,'p','Nenhum aditivo registrado neste contrato.');
    q('#vigenteRS').textContent=fmt(total);q('#incluirRS').disabled=false;
   }catch{lista.replaceChildren();linha(lista,'p','Confira o valor inicial e os vínculos dos aditivos anteriores. Novo lançamento bloqueado.')}
 }
 async function ler(id,salvo=true){
   vez++;q('#edicaoRS').hidden=true;q('#relerRS').hidden=true;msg.textContent='Consultando contratos…';
   try{
    dados=await window.aditivosObra.ler();if(!d.isConnected)return;
    if(!dados.contratos.length){msg.textContent='Nenhum contrato cadastrado nesta obra.';return}
    sel.replaceChildren();dados.contratos.forEach((a,i)=>sel.add(new Option([a.nome||'Contrato '+(i+1),a.fornecedor].filter(Boolean).join(' · '),String(i))));
    sel.selectedIndex=Math.max(0,dados.contratos.findIndex(a=>a.id===id));q('#edicaoRS').hidden=false;
    msg.textContent=salvo&&id!=null?'Aditivo registrado. Valor vigente atualizado.':'';mostrar();
   }catch{msg.textContent=salvo&&id!=null?'Aditivo salvo. Atualize para rever o histórico.':'Não foi possível carregar os contratos.';q('#relerRS').hidden=false}
 }
 q('#relerRS').onclick=()=>ler();sel.onchange=()=>{msg.textContent='';mostrar()};
 q('#incluirRS').onclick=()=>{msg.textContent='';sel.disabled=true;form.hidden=false;q('#incluirRS').hidden=true;f.dia.value=hoje();q('output').textContent=fmt(total);f.rs.focus()};
 q('#cancelarRS').onclick=fechar;
 form.oninput=()=>{restaurar();const n=dinheiro(f.valor.value);q('output').textContent=n?fmt(total)+' + '+fmt(n)+' = '+fmt(total+n):'Use o formato 1.250,00'};
 form.onsubmit=async e=>{
  e.preventDefault();if(ocupado)return;
  const rs=f.rs.value.trim().toUpperCase().replace(/[\s/]+/g,'-'),motivo=f.motivo.value.trim(),centavos=dinheiro(f.valor.value);
  if(!/^[A-Z0-9][A-Z0-9._-]{0,47}$/.test(rs)||motivo.length<3||!centavos||!Number.isSafeInteger(total+centavos)){erro.textContent='Confira o código da RS, o motivo e o valor em reais.';return}
  if(!revisando){revisando=true;q('[type=submit]').textContent='Confirmar aditivo';q('output').textContent='RS '+rs+' · '+data(f.dia.value)+' · '+fmt(total)+' → '+fmt(total+centavos);return}
  travar(true);erro.textContent='Salvando…';
  try{
   await window.aditivosObra.gravar({obra:dados.obra,indice,contratoId:c.id,base:JSON.stringify([c,dados.aditivos]),rs,motivo,centavos,data:f.dia.value});
   travar(false);fechar();await ler(c.id);d.scrollTop=0;
  }catch(ex){travar(false);sel.disabled=true;restaurar();erro.textContent=ex.tipo==='duplicada'?'Esta RS já consta no contrato.':ex.tipo==='conflito'?'O contrato mudou. Confira o histórico antes de registrar.':'Gravação não confirmada. Confira o histórico antes de repetir.';q('#relerRS').hidden=false}
 };
 d.showModal();ler(inicial,false);
}
window.abrirContratosRS=abrir;
const obs=new MutationObserver(botao);obs.observe(document.body,{attributes:true,attributeFilter:['class']});botao();
})();
