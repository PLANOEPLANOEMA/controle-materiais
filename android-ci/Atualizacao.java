package com.plano.controlemateriais.obras;

import android.app.*;
import android.content.*;
import android.content.pm.*;
import android.graphics.*;
import android.graphics.drawable.GradientDrawable;
import android.net.Uri;
import android.os.*;
import android.provider.Settings;
import android.util.Base64;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.lang.ref.WeakReference;
import java.net.*;
import java.nio.charset.StandardCharsets;
import java.security.*;
import java.security.cert.CertificateFactory;
import java.util.Locale;
import java.util.concurrent.*;

// Só o aplicativo nativo decide quando desbloquear. Nenhuma URL vem da WebView ou do cadastro.
final class Atualizacao {
    private static final String BASE="https://planoeplanoema.github.io/controle-materiais/downloads/";
    private static final int MAX_APK=96*1024*1024;
    private static final String PREF="versao-obrigatoria";
    private final Activity tela;
    private final ExecutorService fila=Executors.newSingleThreadExecutor();
    private final Handler ui=new Handler(Looper.getMainLooper());
    private Dialog bloqueio;
    private TextView titulo,descricao;
    private ProgressBar progresso;
    private Button botao;
    private boolean ativa, preparando, configuracao, permitido;
    private int geracao, sessao=-1;
    private Oferta oferta;
    private static WeakReference<Atualizacao> atual=new WeakReference<>(null);

    Atualizacao(Activity a){tela=a;}
    private int dp(int n){return Math.round(n*tela.getResources().getDisplayMetrics().density);}
    private TextView texto(String s,int tam,int cor,boolean negrito){
        TextView t=new TextView(tela);
        t.setText(s);t.setTextColor(cor);t.setTextSize(tam);
        t.setGravity(Gravity.CENTER);
        if(negrito)t.setTypeface(Typeface.DEFAULT_BOLD);
        return t;
    }
    private void bloquear(){
        permitido=false;
        tela.findViewById(android.R.id.content).setVisibility(View.INVISIBLE);
        if(bloqueio!=null && bloqueio.isShowing())return;
        bloqueio=new Dialog(tela,android.R.style.Theme_Material_Light_NoActionBar);
        bloqueio.setCancelable(false);bloqueio.setCanceledOnTouchOutside(false);
        ScrollView fundo=new ScrollView(tela);fundo.setFillViewport(true);
        fundo.setBackgroundColor(0xff123967);
        LinearLayout centro=new LinearLayout(tela);centro.setGravity(Gravity.CENTER);
        centro.setOrientation(LinearLayout.VERTICAL);centro.setPadding(dp(18),dp(24),dp(18),dp(24));
        fundo.addView(centro);
        LinearLayout caixa=new LinearLayout(tela);caixa.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bordas=new GradientDrawable();bordas.setColor(Color.WHITE);bordas.setCornerRadius(dp(20));
        caixa.setBackground(bordas);caixa.setGravity(Gravity.CENTER_HORIZONTAL);caixa.setPadding(dp(22),dp(28),dp(22),dp(26));
        centro.addView(caixa,new LinearLayout.LayoutParams(Math.min(dp(410),tela.getResources().getDisplayMetrics().widthPixels-dp(36)),-2));
        ImageView marca=new ImageView(tela);marca.setImageDrawable(tela.getApplicationInfo().loadIcon(tela.getPackageManager()));
        caixa.addView(marca,dp(60),dp(60));
        TextView cab=texto("PLANO&PLANO  •  OBRAS",12,0xff245d95,true);
        cab.setPadding(0,dp(13),0,dp(22));caixa.addView(cab);
        titulo=texto("",23,0xff153865,true);caixa.addView(titulo);
        descricao=texto("",16,0xff445d74,false);descricao.setPadding(0,dp(14),0,dp(20));
        descricao.setLineSpacing(dp(3),1f);caixa.addView(descricao);
        progresso=new ProgressBar(tela,null,android.R.attr.progressBarStyleHorizontal);
        progresso.setMax(100);caixa.addView(progresso,-1,dp(12));
        botao=new Button(tela);botao.setAllCaps(false);botao.setTextSize(16);
        botao.setTextColor(Color.WHITE);botao.setMinHeight(dp(52));
        GradientDrawable azul=new GradientDrawable();azul.setColor(0xff15528a);azul.setCornerRadius(dp(12));
        botao.setBackground(azul);caixa.addView(botao,-1,-2);
        bloqueio.setContentView(fundo);
        bloqueio.getWindow().setStatusBarColor(0xff123967);
        bloqueio.getWindow().setNavigationBarColor(0xff123967);
        bloqueio.show();
    }
    private void mostrar(String t,String d,String acao,Runnable fn){
        if(tela.isFinishing()||tela.isDestroyed())return;
        bloquear();titulo.setText(t);descricao.setText(d);
        progresso.setVisibility(fn==null?View.VISIBLE:View.GONE);
        progresso.setIndeterminate(true);
        botao.setVisibility(fn!=null?View.VISIBLE:View.GONE);
        botao.setText(acao);botao.setEnabled(fn!=null);
        botao.setOnClickListener(v->{if(fn!=null&&ativa&&!preparando){v.setEnabled(false);fn.run();}});
    }
    void iniciar(){
        ativa=true;atual=new WeakReference<>(this);
        if(preparando)return;
        if(configuracao){
            configuracao=false;
            if(podeInstalar() && oferta!=null){baixar();return;}
            exigir("Autorize a instalação pelo Plano&Plano nas configurações do Android para continuar.");return;
        }
        if(sessao>=0){cancelarSessao();exigir("A atualização ainda não foi concluída. Toque para tentar novamente.");return;}
        conferir();
    }
    void pausar(){ativa=false;}
    void destruir(){
        ativa=false;geracao++;
        if(atual.get()==this)atual.clear();
        ui.removeCallbacksAndMessages(null);fila.shutdownNow();
        if(bloqueio!=null)bloqueio.dismiss();
    }
    private void conferir(){
        int pedido=++geracao;
        mostrar("Conferindo versão","Verificando se há uma atualização disponível…",null,null);
        fila.execute(()->{
            try{
                PackageInfo local=tela.getPackageManager().getPackageInfo(tela.getPackageName(),flags());
                byte[] certificado=assinatura(local);
                Oferta v=oferta(certificado);
                long instalada=codigo(local);
                SharedPreferences pref=tela.getSharedPreferences(PREF,Context.MODE_PRIVATE);
                long minima=pref.getLong("minima",0);
                if(v.codigo<minima||v.codigo<instalada)throw new IOException();
                if(v.codigo>minima&&!pref.edit().putLong("minima",v.codigo).commit())throw new IOException();
                ui.post(()->{
                    if(pedido!=geracao||!ativa)return;
                    if(v.codigo==instalada){
                        oferta=null;permitido=true;
                        tela.findViewById(android.R.id.content).setVisibility(View.VISIBLE);
                        bloqueio.dismiss();
                    }else{oferta=v;exigir("Instale a nova versão para continuar usando o aplicativo.");}
                });
            }catch(Exception e){ui.post(()->{
                if(pedido==geracao&&ativa)mostrar("Não foi possível verificar a versão",
                    "Confira a conexão com a internet e tente novamente. Seus dados locais foram preservados.",
                    "Tentar novamente",this::conferir);
            });}
        });
    }
    private void exigir(String detalhe){
        if(oferta==null){conferir();return;}
        mostrar("Atualização obrigatória","Versão "+oferta.nome+"  •  "+String.format(new Locale("pt","BR"),"%.1f MB",oferta.bytes/1000000.0)+"\n\n"+detalhe,"Atualizar agora",this::atualizar);
    }
    private static int flags(){return Build.VERSION.SDK_INT>=28?PackageManager.GET_SIGNING_CERTIFICATES:PackageManager.GET_SIGNATURES;}
    private static long codigo(PackageInfo p){return Build.VERSION.SDK_INT>=28?p.getLongVersionCode():p.versionCode;}
    private static byte[] assinatura(PackageInfo info)throws Exception{
        android.content.pm.Signature[] assinantes=Build.VERSION.SDK_INT>=28?info.signingInfo.getApkContentsSigners():info.signatures;
        if(assinantes==null||assinantes.length!=1)throw new IOException();
        return assinantes[0].toByteArray();
    }
    private static HttpURLConnection abrir(String arquivo,int maximo)throws Exception{
        HttpURLConnection c=(HttpURLConnection)new URL(BASE+arquivo).openConnection();
        try{
            c.setInstanceFollowRedirects(false);c.setUseCaches(false);
            c.setRequestProperty("Cache-Control","no-cache, no-store");
            c.setRequestProperty("Accept-Encoding","identity");c.setConnectTimeout(10000);c.setReadTimeout(20000);
            if(c.getResponseCode()!=200||c.getContentLength()>maximo)throw new IOException();
            return c;
        }catch(Exception e){c.disconnect();throw e;}
    }
    static final class Oferta{
        final int codigo,bytes;final String nome,resumo;
        Oferta(String[] f)throws IOException{
            codigo=Integer.parseInt(f[2]);nome=f[3];bytes=Integer.parseInt(f[4]);resumo=f[5];
            if(codigo<1||!nome.matches("[0-9]{1,5}\\.[0-9]{1,5}\\.[0-9]{1,5}")||bytes<1024||bytes>MAX_APK||!resumo.matches("[0-9a-f]{64}"))throw new IOException();
        }
    }
    private Oferta oferta(byte[] cert)throws Exception{
        HttpURLConnection c=abrir("versao-android.txt?t="+System.currentTimeMillis(),4096);
        ByteArrayOutputStream out=new ByteArrayOutputStream();
        try(InputStream in=c.getInputStream()){
            byte[] b=new byte[1024];int n;
            while((n=in.read(b))!=-1){if(n+out.size()>4096)throw new IOException();out.write(b,0,n);}
        }finally{c.disconnect();}
        String[] f=new String(out.toByteArray(),StandardCharsets.US_ASCII).split("\n",-1);
        if(f.length!=8||!f[7].isEmpty()||!f[0].equals("PlanoObras-v1")||!tela.getPackageName().equals(f[1]))throw new IOException();
        PublicKey pk=CertificateFactory.getInstance("X.509").generateCertificate(new ByteArrayInputStream(cert)).getPublicKey();
        java.security.Signature sig=java.security.Signature.getInstance("SHA256withRSA");
        sig.initVerify(pk);
        for(int i=0;i<6;i++)sig.update((f[i]+"\n").getBytes(StandardCharsets.US_ASCII));
        if(!sig.verify(Base64.decode(f[6],Base64.NO_WRAP)))throw new GeneralSecurityException();
        return new Oferta(f);
    }
    private boolean podeInstalar(){return Build.VERSION.SDK_INT<26||tela.getPackageManager().canRequestPackageInstalls();}
    private void atualizar(){
        if(podeInstalar()){baixar();return;}
        configuracao=true;
        try{tela.startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,Uri.parse("package:"+tela.getPackageName())));}
        catch(Exception e){configuracao=false;exigir("Não foi possível abrir a autorização do Android. Consulte o responsável pelo aparelho.");}
    }
    private void baixar(){
        final Oferta v=oferta;
        if(v==null||!podeInstalar()){conferir();return;}
        final int pedido=++geracao;
        preparando=true;
        mostrar("Baixando atualização","Versão "+v.nome,null,null);progresso.setIndeterminate(false);progresso.setProgress(0);
        fila.execute(()->{
            File arquivo=null;
            try{
                arquivo=File.createTempFile("obras-", ".apk",tela.getCacheDir());
                MessageDigest hash=MessageDigest.getInstance("SHA-256");
                HttpURLConnection c=abrir("PlanoEPlano-"+v.nome+".apk",v.bytes);
                int bytes=0,ultimo=-1;
                try(InputStream in=c.getInputStream();FileOutputStream out=new FileOutputStream(arquivo)){
                    byte[] bloco=new byte[65536];int n;
                    while((n=in.read(bloco))!=-1){
                        if(Thread.currentThread().isInterrupted()||(bytes+=n)>v.bytes)throw new IOException();
                        hash.update(bloco,0,n);out.write(bloco,0,n);
                        final int pct=(int)(100L*bytes/v.bytes);
                        if(pct!=ultimo){ultimo=pct;ui.post(()->{if(geracao==pedido)progresso.setProgress(pct);});}
                    }
                }finally{c.disconnect();}
                StringBuilder hex=new StringBuilder();
                for(byte n:hash.digest())hex.append(String.format(Locale.US,"%02x",n&255));
                if(bytes!=v.bytes||!v.resumo.equals(hex.toString()))throw new IOException();
                PackageManager pm=tela.getPackageManager();
                PackageInfo apk=pm.getPackageArchiveInfo(arquivo.getAbsolutePath(),flags());
                PackageInfo local=pm.getPackageInfo(tela.getPackageName(),flags());
                if(apk==null||!local.packageName.equals(apk.packageName)||codigo(apk)!=v.codigo||codigo(apk)<=codigo(local)
                    ||!v.nome.equals(apk.versionName)||!MessageDigest.isEqual(assinatura(local),assinatura(apk)))throw new GeneralSecurityException();
                instalar(arquivo,v,pedido);
            }catch(Exception e){ui.post(()->{
                if(geracao!=pedido)return;
                preparando=false;
                if(ativa)mostrar("Atualização interrompida","Verifique a conexão e o espaço no aparelho. O aplicativo instalado foi mantido.","Tentar novamente",this::conferir);
            });}finally{if(arquivo!=null)arquivo.delete();}
        });
    }
    private void instalar(File arquivo,Oferta v,int pedido)throws Exception{
        PackageInstaller pi=tela.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params=new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        params.setAppPackageName(tela.getPackageName());params.setSize(v.bytes);
        if(Build.VERSION.SDK_INT>=31)params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_REQUIRED);
        int id=pi.createSession(params);
        try(PackageInstaller.Session s=pi.openSession(id)){
            try(InputStream in=new FileInputStream(arquivo);OutputStream out=s.openWrite("base.apk",0,v.bytes)){
                byte[] bloco=new byte[65536];int n;while((n=in.read(bloco))!=-1)out.write(bloco,0,n);
                s.fsync(out);
            }
        }catch(Exception e){pi.abandonSession(id);throw e;}
        ui.post(()->{
            preparando=false;
            if(pedido!=geracao||!ativa){try{pi.abandonSession(id);}catch(Exception ignored){}return;}
            sessao=id;
            try(PackageInstaller.Session s=pi.openSession(id)){
                Intent retorno=new Intent(tela,ResultadoInstalacao.class).setAction(tela.getPackageName()+".INSTALAR");
                int op=PendingIntent.FLAG_UPDATE_CURRENT|(Build.VERSION.SDK_INT>=31?PendingIntent.FLAG_MUTABLE:0);
                PendingIntent callback=PendingIntent.getBroadcast(tela,id,retorno,op);
                mostrar("Confirme no Android","Autorize a instalação para concluir a atualização.",null,null);
                s.commit(callback.getIntentSender());
                ui.postDelayed(()->{if(ativa&&sessao==id&&geracao==pedido){cancelarSessao();exigir("Confirme a instalação para continuar.");}},60000);
            }catch(Exception e){cancelarSessao();exigir("O Android não iniciou a instalação. Tente novamente.");}
        });
    }
    private void cancelarSessao(){
        int id=sessao;sessao=-1;
        if(id>=0)try{tela.getPackageManager().getPackageInstaller().abandonSession(id);}catch(Exception ignored){}
    }
    static void resultado(Intent dados){
        Atualizacao a=atual.get();
        if(a==null||a.permitido||a.sessao<0||dados.getIntExtra(PackageInstaller.EXTRA_SESSION_ID,-1)!=a.sessao)return;
        int status=dados.getIntExtra(PackageInstaller.EXTRA_STATUS,PackageInstaller.STATUS_FAILURE);
        if(status==PackageInstaller.STATUS_PENDING_USER_ACTION && a.ativa){
            Intent confirmar=dados.getParcelableExtra(Intent.EXTRA_INTENT);
            if(confirmar!=null)try{a.tela.startActivity(confirmar);return;}catch(Exception ignored){}
        }
        a.cancelarSessao();
        if(a.ativa)a.exigir("A instalação não foi concluída. Atualize para continuar.");
    }
}
