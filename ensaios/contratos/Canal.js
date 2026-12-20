// Adaptador privado para a conta de operação. Desativado até a vinculação dos dispositivos.
function criarCanal(dependencias){
 const {projeto,habilitar,fetch,estadoLocal,hash}=dependencias;
 if(!/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projeto))throw Error('Projeto inválido');
 const raiz='https://firestore.googleapis.com/v1/projects/'+projeto+'/databases/(default)/documents/';
 const endpoint='https://fcm.googleapis.com/v1/projects/'+projeto+'/messages:send';
 function dec(v){
  if(v.mapValue)return campos(v.mapValue.fields);
  if(v.arrayValue)return (v.arrayValue.values||[]).map(dec);
  if(v.integerValue!==undefined)return Number(v.integerValue);
  return v.doubleValue??v.stringValue??v.booleanValue??v.timestampValue??null;
 }
 function campos(map){
  const res=Object.create(null);
  for(const k of Object.keys(map||{}))res[k]=dec(map[k]);
  return res;
 }
 function doc(path,camposLidos){
  if(!habilitar())throw Error('Canal desativado');
  const r=fetch(raiz+path+'?'+camposLidos.map(k=>'mask.fieldPaths='+encodeURIComponent(k)).join('&'));
  return r?campos(r.fields):null;
 }
 function listar(path,camposLidos){
  if(!habilitar())return [];
  let token='';const acumulado=[];
  do{
   const resp=fetch(raiz+path+'?pageSize=100&'+camposLidos.map(k=>'mask.fieldPaths='+encodeURIComponent(k)).join('&')+(token?'&pageToken='+encodeURIComponent(token):''));
   if(!resp)throw Error('Lista indisponível');
   for(const x of resp.documents||[]){
    const id=x.name.split('/').pop();
    if(!/^[a-zA-Z0-9_-]{1,128}$/.test(id))continue;
    acumulado.push({...campos(x.fields),id});
   }
   token=resp.nextPageToken;
  }while(token);
  return acumulado;
 }
 const envios=new Map();
 const alvos=obra=>{
  const grupo=[];
  for(const p of listar('acessos',['ativo','obras'])){
   if(!elegivel({id:obra,ativo:true},{...p,consentimento:true,emailVerificado:true}))continue;
   const terminais=listar('acessos/'+p.id+'/aparelhos',['ativo','uid','consentimento','token','emailVerificado','expira']);
   const aceitos=terminais.filter(t=>t.ativo===true&&t.uid===p.id&&t.emailVerificado===true&&t.consentimento===true&&
      Number.isFinite(t.expira)&&t.expira>Date.now()&&typeof t.token==='string'&&t.token.length>=20&&t.token.length<4096);
   if(!aceitos.length)continue;
   envios.set(obra+'/'+p.id,aceitos);
   grupo.push({uid:p.id,obras:p.obras,ativo:true,consentimento:true,emailVerificado:true});
  }
  return grupo;
 };
 const chave=id=>'controle-'+hash(projeto+'|'+id);
 return {
  obras:()=>listar('obras',['ativo']).filter(o=>o.ativo===true&&/^[a-z][a-z0-9-]{1,43}$/.test(o.id)),
  estado:id=>JSON.parse(estadoLocal.getProperty(chave(id))||'null'),
  ler:p=>doc(p,['dados.contratos','dados.nfs','dados.aditivos']),
  destinatarios:alvos,
  guardar(obra,estado,fila){
   if(!habilitar()||estado.obra!==obra)throw Error('Escopo inválido');
   const gravar=JSON.stringify(estado);
   if(gravar.length>7800)throw Error('Capacidade local excedida. Divida o estado por contrato.');
   // Reserva as faixas antes do envio para evitar repetição em caso de resposta perdida.
   estadoLocal.setProperty(chave(obra),gravar);
   const feitos=new Set();
   for(const {aviso,uid} of fila){
    if(aviso.obra!==obra||!habilitar())continue;
    for(const dispositivo of envios.get(obra+'/'+uid)||[]){
     const k=hash(aviso.chave+'|'+dispositivo.token);
     if(feitos.has(k))continue;
     feitos.add(k);
     const obraAtual=doc('obras/'+obra,['ativo']);
     const p=doc('acessos/'+uid,['ativo','obras']);
     const t=doc('acessos/'+uid+'/aparelhos/'+dispositivo.id,['ativo','uid','consentimento','token','emailVerificado','expira']);
     if(!obraAtual||!p||!t||t.uid!==uid||t.ativo!==true||t.token!==dispositivo.token||!(t.expira>Date.now())||
       !elegivel({id:obra,ativo:obraAtual.ativo},{...p,consentimento:t.consentimento,emailVerificado:t.emailVerificado}))continue;
     // O contrato, a obra, a RS e os valores só ficam disponíveis após login.
     const pedido={message:{token:t.token,notification:{title:aviso.titulo,body:aviso.mensagem},
       android:{priority:'normal',ttl:'3600s',notification:{tag:k,visibility:'PRIVATE',channel_id:'contratos'}}}};
     fetch(endpoint,pedido);
    }
   }
  }
 };
}
function canalGooglePrivado(){
 const props=PropertiesService.getScriptProperties();
 const ativo=()=>props.getProperty('ATIVADO')==='SIM';
 if(!ativo())return null;
 return criarCanal({projeto:props.getProperty('PROJETO'),habilitar:ativo,estadoLocal:props,
 hash:s=>Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256,s)).replace(/=+$/,''),
 fetch:(url,body)=>{
   const r=UrlFetchApp.fetch(url,{method:body?'post':'get',followRedirects:false,muteHttpExceptions:true,
    headers:{Authorization:'Bearer '+ScriptApp.getOAuthToken()},...(body?{contentType:'application/json',payload:JSON.stringify(body)}:{})});
   const status=r.getResponseCode();
   if(status===404&&!body)return null;
   if(status<200||status>=300)throw Error('Serviço indisponível ('+status+')');
   return JSON.parse(r.getContentText());
 }});
}
if(typeof module!=='undefined')module.exports={criarCanal};
