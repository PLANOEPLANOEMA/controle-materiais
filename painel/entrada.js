const el=id=>document.getElementById(id);
const form=el('conta'),{email,senha,confirme}=form.elements;
const aviso=(txt,erro=false)=>{el('aviso').textContent=txt;el('aviso').dataset.tipo=erro?'erro':'info'};
let modo='entrar',ocupado=true,auth,mod,authAPI;
const definirBusy=v=>{ocupado=v;for(const k of ['enviar','criar','recuperar','voltar'])el(k).disabled=v;email.readOnly=v;senha.readOnly=v;confirme.readOnly=v};
function trocar(dest){
  modo=dest;
  const nova=dest==='criar',rec=dest==='recuperar',login=dest==='entrar';
  const [titulo,descricao,acao]={
    entrar:['Entrar no painel','Use o e-mail verificado da sua conta.','Entrar'],
    criar:['Primeiro acesso','Crie sua senha e confirme o link recebido por e-mail. Somente o administrador geral pode liberar obras e permissões.','Criar conta e verificar e-mail'],
    recuperar:['Recuperar senha','Informe o e-mail cadastrado para receber o link de recuperação.','Enviar link'],
    verificar:['Confirmar e-mail','Digite a senha da conta para receber outro link de confirmação.','Reenviar verificação']
  }[dest];
  el('titulo').textContent=titulo;el('descricao').textContent=descricao;el('enviar').textContent=acao;
  el('linhaSenha').hidden=senha.disabled=rec;
  el('linhaConfirme').hidden=confirme.disabled=!nova;confirme.required=nova;
  el('rotulo').textContent=nova?'Nova senha • 12 ou mais caracteres':'Senha';
  senha.minLength=nova?12:1;senha.autocomplete=nova?'new-password':'current-password';
  senha.value=confirme.value='';el('criar').hidden=!login;el('voltar').hidden=login;
  el('recuperar').hidden=!login;aviso('');
}
for(const k of ['criar','recuperar','voltar'])el(k).onclick=()=>{if(!ocupado)trocar(k==='voltar'?'entrar':k)};
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(ocupado)return;
  const mail=email.value.trim().toLowerCase();
  if(!mail||!form.reportValidity())return;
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
      try{
        if(!user.emailVerified)await authAPI.sendEmailVerification(user);
        trocar('entrar');
        aviso(user.emailVerified?'E-mail confirmado. Entre no painel.':'Confira o link enviado por e-mail, inclusive no spam. Depois de confirmar, volte aqui e entre. A liberação do perfil é separada.');
      }catch{trocar('verificar');aviso('A conta existe. Não foi possível enviar o link. Tente reenviar em alguns minutos.',true)}
      finally{await authAPI.signOut(auth)}
      return;
    }
    const task=mod.entrar('obra',mail,senha.value);limpar();
    const ativo=await task;
    if(ativo){await mod.sair();aviso('Sua conta está autorizada para a obra. O acesso operacional continua no controle de materiais até a migração.')}
  }catch(err){
    const respostas={pendente:'Pedido registrado. Aguarde a aprovação do administrador geral.',recusada:'Acesso recusado. Entre em contato com o administrador geral.',cancelada:'Solicitação cancelada.',provisionar:'E-mail verificado. A liberação do painel ainda está pendente. Não crie outra conta.'};
    if(err.pedido==='verificar'){trocar('verificar');aviso('Antes de entrar, confirme o e-mail. Se necessário, solicite outro link.');return}
    const limite=err.code==='auth/too-many-requests';
    aviso(respostas[err.pedido]||(limite?'Aguarde alguns minutos antes de tentar outra vez.':modo==='criar'?'Não foi possível cadastrar. Confira os dados. Se a conta já existir, volte ao login ou recupere a senha.':'Acesso não confirmado. Confira os dados e a conexão.'),true);
  }finally{limpar();definirBusy(false)}
});
async function iniciar(){
 if(!window.isSecureContext||window.top!==window.self)throw Error();
 mod=await import('./acesso.js');
 authAPI=await import('https://www.gstatic.com/firebasejs/10.12.4/firebase-auth.js');
 auth=authAPI.getAuth(mod.app);
 window.gestaoObras=await import('./gestao.js');
 if(!window.PainelObras)throw Error();
 const cadastro=window.location?.hash==='#primeiro-acesso';
 if(cadastro)window.history.replaceState(null,'',window.location.pathname+window.location.search);
 definirBusy(false);trocar(cadastro?'criar':'entrar');
}
iniciar().catch(()=>aviso('Não foi possível conectar ao serviço de acesso. Atualize a página ou tente em outra rede.',true));
