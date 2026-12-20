const el=id=>document.getElementById(id);
const form=el('conta'),{email,senha,confirme}=form.elements;
const aviso=(txt,erro=false)=>{el('aviso').textContent=txt;el('aviso').dataset.tipo=erro?'erro':'info'};
const gestao=window.areaLogin==='painel';
const solicitante=document.createElement('label'),destino=document.createElement('label');
solicitante.innerHTML='Nome completo<input name="pessoa" autocomplete="name" maxlength="80" placeholder="Seu nome completo">';
destino.innerHTML='Código da obra<input name="obra" autocapitalize="none" maxlength="44" autocomplete="off" placeholder="Digite o código da sua obra">';
form.prepend(solicitante,destino);
const nome=solicitante.querySelector('input'),obra=destino.querySelector('input');
let modo='entrar',ocupado=true,auth,mod,authAPI;
const definirBusy=v=>{ocupado=v;nome.readOnly=obra.readOnly=v;for(const k of ['enviar','criar','recuperar','voltar'])el(k).disabled=v;email.readOnly=v;senha.readOnly=v;confirme.readOnly=v};
function trocar(dest){
  if(gestao && dest==='criar')return;
  modo=dest;
  const nova=dest==='criar',rec=dest==='recuperar',login=dest==='entrar';
  const [titulo,descricao,acao]={
    entrar:gestao?['Acesso da gerência e supervisão','','Entrar no Painel Geral']:['Acesso da equipe','Entre com sua conta aprovada ou solicite acesso à obra.','Entrar na obra'],
    criar:['Primeiro acesso','O pedido segue para o administrador geral. Para entrar, confirme o e-mail e aguarde a aprovação.','Cadastrar e solicitar acesso'],
    recuperar:['Recuperar senha','Informe o e-mail cadastrado para receber o link de recuperação.','Enviar link'],
    verificar:['Confirmar e-mail','Digite a senha da conta para receber outro link de confirmação.','Reenviar verificação']
  }[dest];
  el('titulo').textContent=titulo;el('descricao').textContent=descricao;el('descricao').hidden=!descricao;el('enviar').textContent=acao;
  solicitante.hidden=destino.hidden=nome.disabled=obra.disabled=!nova;
  nome.required=obra.required=nova;
  if(!nova)nome.value=obra.value='';
  el('linhaSenha').hidden=senha.disabled=rec;
  el('linhaConfirme').hidden=confirme.disabled=!nova;confirme.required=nova;
  el('rotulo').textContent=nova?'Nova senha • 12 ou mais caracteres':'Senha';
  senha.minLength=nova?12:1;senha.autocomplete=nova?'new-password':'current-password';
  senha.value=confirme.value='';el('criar').hidden=gestao||!login;el('voltar').hidden=login;
  el('recuperar').hidden=!login;aviso('');
}
for(const k of ['criar','recuperar','voltar'])el(k).onclick=()=>{if(!ocupado)trocar(k==='voltar'?'entrar':k)};
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(ocupado)return;
  const mail=email.value.trim().toLowerCase();
  if(!mail||!form.reportValidity())return;
  const pessoa=nome.value.trim(),codigo=obra.value.trim().toLowerCase();
  if(modo==='criar'&&(!pessoa||pessoa.length>80||!(/^[a-z][a-z0-9-]{1,43}$/).test(codigo)||['constructor','prototype'].includes(codigo))){
    aviso('Informe seu nome e o código fornecido pela empresa.',true);return;
  }
  if(modo==='criar'&&(senha.value.length<12||senha.value!==confirme.value)){
    aviso('Use pelo menos 12 caracteres e repita a mesma senha nos dois campos.',true);return;
  }
  definirBusy(true);
  aviso('Aguarde…');
  const limpar=()=>{senha.value=confirme.value=''};
  try{
    if(modo==='recuperar'){
      try{await authAPI.sendPasswordResetEmail(auth,mail)}catch(err){if(err.code!=='auth/user-not-found')throw err}
      trocar('entrar');aviso('Se o e-mail estiver cadastrado, confira a caixa de entrada e o spam.');return;
    }
    if(modo==='criar'||modo==='verificar'){
      const criar=modo==='criar';
      const tarefa=criar?authAPI.createUserWithEmailAndPassword(auth,mail,senha.value):authAPI.signInWithEmailAndPassword(auth,mail,senha.value);
      limpar();
      const {user}=await tarefa;
      let solicitado=false;
      if(criar){
        try{await window.gestaoObras.enviarPrimeiroPedido(user,pessoa,codigo);solicitado=true}catch{}
      }
      try{
        if(!user.emailVerified)await authAPI.sendEmailVerification(user);
        trocar('entrar');
        aviso(solicitado?'Pedido enviado ao administrador geral. Clique no link que enviamos por e-mail para concluir seu cadastro. Aguarde a aprovação para entrar na obra.':criar?'Conta criada, mas o pedido não foi confirmado. Verifique o e-mail e entre novamente para completar a solicitação.':user.emailVerified?'E-mail confirmado. Entre com sua conta.':'Clique no link que enviamos por e-mail para concluir seu cadastro. Confira também a pasta de spam. O acesso à obra depende de aprovação.',criar&&!solicitado);
      }catch{trocar('verificar');aviso(solicitado?'Pedido enviado. O link de confirmação falhou. Reenvie a verificação.':'A conta existe. Não foi possível enviar o link. Tente reenviar em alguns minutos.',true)}
      finally{await authAPI.signOut(auth)}
      return;
    }
    el('login-screen').dataset.entrada='aguarde';
    aviso(gestao?'Abrindo o Painel Geral…':'Verificando seu acesso à obra…');
    const task=mod.entrar('obra',mail,senha.value);limpar();
    const ativo=await task;
    if(!ativo)throw Error();
    window.auth.mostrarApp(ativo);
  }catch(err){
    const respostas={rede:'Não foi possível confirmar o acesso pela rede. Confira a conexão e tente novamente.',equipe:'Use a entrada do Controle de Materiais. O Painel Geral é reservado à gerência e supervisão.',semObra:'Nenhuma obra ativa vinculada à sua conta. Consulte a gerência geral.',pendente:'Pedido registrado. Aguarde a aprovação do administrador geral.',recusada:'Acesso recusado. Entre em contato com o administrador geral.',cancelada:'Solicitação cancelada.',provisionar:'E-mail verificado. A liberação do painel ainda está pendente. Não crie outra conta.'};
    if(err.pedido==='verificar'){trocar('verificar');aviso('Antes de entrar, confirme o e-mail. Se necessário, solicite outro link.');return}
    const limite=err.code==='auth/too-many-requests';
    aviso(respostas[err.pedido]||(limite?'Aguarde alguns minutos antes de tentar outra vez.':modo==='criar'?'Se já tem conta, volte ao login e entre para solicitar acesso. Confira o e-mail ou recupere a senha.':'Acesso não confirmado. Confira os dados e a conexão.'),true);
  }finally{limpar();delete el('login-screen').dataset.entrada;definirBusy(false)}
});
async function iniciar(){
 if(!window.isSecureContext||window.top!==window.self)throw Error();
 mod=window.acessoSeguro;
 authAPI=await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js');
 auth=authAPI.getAuth(mod.app);
 auth.languageCode='pt-BR';
 if(!window.gestaoObras)throw Error();
 if(!window.PainelObras||!window.__fb)throw Error();
 const cadastro=window.location?.hash==='#primeiro-acesso';
 if(cadastro)window.history.replaceState(null,'',window.location.pathname+window.location.search);
 definirBusy(false);trocar(cadastro?'criar':'entrar');
 try{
   const avisos={
    perfil:'Seu acesso foi atualizado. Entre novamente para conferir as obras liberadas.',
    conta:'A conta conectada mudou ou foi desconectada. Entre novamente.',
    obra:'Uma obra deixou de estar disponível para sua conta. Entre novamente.',
    tempo:'Sua sessão expirou. Entre novamente.',
    validacao:'Não foi possível manter a verificação de acesso. Confira sua conexão e entre novamente.',
    acesso:'A sessão foi encerrada por segurança. Entre novamente.'
   };
   const k='motivo-saida-obra',motivo=window.sessionStorage?.getItem(k);
   window.sessionStorage?.removeItem(k);
   if(!cadastro&&Object.hasOwn(avisos,motivo))aviso(avisos[motivo],true);
 }catch{}
}
iniciar().catch(()=>aviso('Não foi possível conectar ao serviço de acesso. Atualize a página ou tente em outra rede.',true));
