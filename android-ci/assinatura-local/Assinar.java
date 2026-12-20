import java.io.*;
import java.nio.file.*;
import java.util.*;
import java.util.zip.*;
import java.security.*;
import java.security.cert.X509Certificate;
import java.nio.charset.StandardCharsets;
import com.android.apksig.ApkSigner;
import com.android.apksig.apk.ApkUtils;
import com.android.apksig.ApkVerifier;
public class Assinar {
  public static void main(String[] args) throws Exception {
    // Executar em ambiente local, fora do repositório, com a biblioteca apksig 8.7.3.
    // O ID do app, o certificado e a URL de distribuição são permanentes.
    // Conferir os números no aapt antes e depois. Publicar juntos o APK e versao-android.txt.
    if(args.length!=6)throw new IllegalArgumentException("informe APK alinhado, pasta de saída, cofre ZIP, caminho da senha, versionCode e versionName");
    if(System.getenv("GITHUB_ACTIONS")!=null)throw new SecurityException("Assinatura exclusivamente local.");
    int codigo=Integer.parseInt(args[4]);
    String versao=args[5];
    if(codigo<34||!versao.matches("[0-9]{1,5}[.][0-9]{1,5}[.][0-9]{1,5}"))throw new IllegalArgumentException("versão fora do padrão");
    final String fingerprint="cd79ad20291144e49a74869761ea11feaee3baac257460a91f8183d9c2277714";
    Path manifesto=Path.of(args[1],"versao-android.txt");
    if(Files.exists(manifesto))throw new IOException("manifesto já existente");
    var origem=Path.of(args[0]);var destino=Path.of(args[1],"PlanoEPlano-"+versao+".apk");
    if(!Files.exists(origem)||Files.exists(destino))throw new IOException("origem ausente ou saída já existente");
    try(ZipFile z=new ZipFile(origem.toFile());InputStream in=z.getInputStream(z.getEntry("AndroidManifest.xml"))){
      var m=java.nio.ByteBuffer.wrap(in.readAllBytes()).order(java.nio.ByteOrder.LITTLE_ENDIAN);
      if(ApkUtils.getDebuggableFromBinaryAndroidManifest(m.duplicate()) ||
         !ApkUtils.getPackageNameFromBinaryAndroidManifest(m.duplicate()).equals("com.plano.controlemateriais.obras") ||
         ApkUtils.getLongVersionCodeFromBinaryAndroidManifest(m.duplicate())!=codigo ||
         !args[4].equals(String.valueOf(codigo)))throw new SecurityException("Aplicativo, versão ou configuração de produção inválidos");
    }
    var cofre=KeyStore.getInstance("PKCS12");
    char[] pass=Files.readString(Path.of(args[3])).strip().toCharArray();
    try(ZipFile z=new ZipFile(args[2]);InputStream raw=z.getInputStream(z.getEntry("PlanoObras.p12"))){cofre.load(raw,pass);}
    var key=(PrivateKey)cofre.getKey("obras",pass);
    Arrays.fill(pass,'\0');
    var cert=(X509Certificate)cofre.getCertificate("obras");
    cert.checkValidity();
    var dig=MessageDigest.getInstance("SHA-256");
    if(!HexFormat.of().formatHex(dig.digest(cert.getEncoded())).equals(fingerprint))throw new SecurityException();
    var s=new ApkSigner.SignerConfig.Builder("OBRAS",key,List.of(cert)).build();
    new ApkSigner.Builder(List.of(s)).setInputApk(origem.toFile()).setOutputApk(destino.toFile())
      .setV1SigningEnabled(true).setV2SigningEnabled(true).setV3SigningEnabled(true).setV4SigningEnabled(false).build().sign();
    var r=new ApkVerifier.Builder(destino.toFile()).build().verify();
    if(!r.isVerified()||!r.isVerifiedUsingV2Scheme()||!r.isVerifiedUsingV3Scheme()||
       r.getSignerCertificates().size()!=1||!r.getSignerCertificates().get(0).equals(cert))throw new SecurityException("APK inválido");
    long bytes=Files.size(destino);
    if(bytes<1024||bytes>96L*1024*1024)throw new IOException("Tamanho de APK inválido");
    var hash=HexFormat.of().formatHex(dig.digest(Files.readAllBytes(destino)));
    String dados=String.join("\n","PlanoObras-v1","com.plano.controlemateriais.obras",args[4],versao,String.valueOf(bytes),hash,"");
    byte[] cabecalho=dados.getBytes(StandardCharsets.US_ASCII);
    var assinador=Signature.getInstance("SHA256withRSA");
    assinador.initSign(key);
    assinador.update(cabecalho);
    var assinatura=assinador.sign();
    assinador.initVerify(cert);
    assinador.update(cabecalho);
    if(!assinador.verify(assinatura))throw new SignatureException();
    Files.writeString(manifesto,dados+Base64.getEncoder().encodeToString(assinatura)+"\n",StandardCharsets.US_ASCII,StandardOpenOption.CREATE_NEW);
    System.out.println(hash);
    System.out.println("Certificado fixo validado. APK verificado com v2 e v3.");
  }
}
