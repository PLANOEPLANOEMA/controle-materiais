from pathlib import Path
p=Path('laboratorio.rules')
p.write_text("""rules_version = '2';
service cloud.firestore {
 match /databases/{database}/documents {
    function perfil(){return get(/databases/$(database)/documents/acessos/$(request.auth.uid)).data;}
    function gerente(id){return request.auth!=null && request.auth.token.email_verified==true && get(/databases/$(database)/documents/obras/$(id)).data.ativo && perfil().ativo && (perfil().get('geral',false) || perfil().obras.get(id,'') in ['admin','supervisor']);}
    function destino(id,k) {
      return id=='vila-emma' ? /databases/$(database)/documents/controle/$(k) : /databases/$(database)/documents/obras/$(id)/controle/$(k);
    }
    function apenas(campos) {
      return resource==null ? request.resource.data.keys().hasOnly(campos) : request.resource.data.diff(resource.data).affectedKeys().hasOnly(campos);
    }
    function nf(x) {
      return apenas(['dados','updatedAt']) && x.updatedAt is int && x.dados.materiais is list && x.dados.nfs is list
       && (resource==null ? x.dados.keys().hasOnly(['materiais','nfs']) : x.dados.diff(resource.data.dados).affectedKeys().hasOnly(['materiais','nfs']));
    }
""" + Path('nf.rules').read_text()+"""
    function alterar(id,k,x){return k=='saldo_nf' && gerente(id) && (nf(x) || acrescimo(id,x));}
    match /controle/{k} {allow create,update: if alterar('vila-emma',k,request.resource.data);}
    match /obras/{o}/controle/{k} {allow create,update: if o!='vila-emma' && alterar(o,k,request.resource.data);}
 }
}
""")
