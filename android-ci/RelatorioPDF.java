package com.plano.controlemateriais.obras;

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
    public void etiquetas(PluginCall call) {
        getActivity().runOnUiThread(()->{
            try {
                android.print.PrintManager pm=(android.print.PrintManager)getActivity().getSystemService(android.content.Context.PRINT_SERVICE);
                pm.print("Etiquetas",getBridge().getWebView().createPrintDocumentAdapter("Etiquetas"),
                    new android.print.PrintAttributes.Builder().setMediaSize(android.print.PrintAttributes.MediaSize.ISO_A4).build());
                call.resolve();
            } catch(Exception e){call.reject("Falha ao imprimir");}
        });
    }

    @PluginMethod
    public void salvar(PluginCall call) {
        String nome = call.getString("nome", "");
        String texto = call.getString("base64", "");
        if (!nome.matches("Relatorio-[A-Za-z0-9_-]{1,70}\\.xlsx") ||
            !texto.startsWith("UEsDB") || texto.length() > 24000000) {
            call.reject("Confira o documento.");
            return;
        }
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")
            .putExtra(Intent.EXTRA_TITLE, nome);
        startActivityForResult(call, intent, "gravar");
    }

    @PluginMethod
    public void anexo(PluginCall call) {
        String nome = call.getString("nome", "");
        String texto = call.getString("base64", "");
        if (!nome.matches("Diario-[0-9a-f]{8}-[0-9a-f]{10}\\.(pdf|docx|xlsx|eml|msg|txt)") ||
                texto.isEmpty() || texto.length() > 4194304) {
            call.reject("Anexo inválido.");
            return;
        }
        String tipo = "application/octet-stream";
        if (nome.endsWith(".pdf")) tipo = "application/pdf";
        if (nome.endsWith(".txt")) tipo = "text/plain";
        if (nome.endsWith(".eml")) tipo = "message/rfc822";
        if (nome.endsWith(".docx")) tipo = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
        if (nome.endsWith(".xlsx")) tipo = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
        Intent destino = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE).setType(tipo).putExtra(Intent.EXTRA_TITLE, nome);
        startActivityForResult(call, destino, "gravar");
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
            call.reject("Não foi possível salvar o arquivo.");
        }
    }
}
