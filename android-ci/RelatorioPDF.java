package com.plano.controlemateriais.painel;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.util.Base64;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.OutputStream;

// O Android concede acesso somente ao destino escolhido pelo usuário.
@CapacitorPlugin(name = "RelatorioPDF")
public class RelatorioPDF extends Plugin {
    @PluginMethod
    public void salvar(PluginCall call) {
        String nome = call.getString("nome", "");
        String texto = call.getString("base64", "");
        boolean ppt = nome.endsWith(".pptx");
        if (!nome.matches("Relatorio-[A-Za-z0-9_-]{1,70}\\.(pdf|pptx)") ||
            !(ppt ? texto.startsWith("UEsDB") : texto.startsWith("JVBERi0")) || texto.length() > 24000000) {
            call.reject("Confira o documento.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType(ppt ? "application/vnd.openxmlformats-officedocument.presentationml.presentation" : "application/pdf")
            .putExtra(Intent.EXTRA_TITLE, nome);
        startActivityForResult(call, intent, "gravar");
    }

    @ActivityCallback
    private void gravar(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK) {
            call.resolve();
            return;
        }
        final Uri uri = result.getData() == null ? null : result.getData().getData();
        if (uri == null || !"content".equals(uri.getScheme())) {
            call.reject("Destino inválido.");
            return;
        }
        try {
            byte[] bytes = Base64.decode(call.getString("base64", ""), Base64.NO_WRAP);
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new java.io.IOException();
                out.write(bytes);
            }
            call.resolve();
        } catch (Exception e) {
            call.reject("Não foi possível salvar o relatório.");
        }
    }
}
