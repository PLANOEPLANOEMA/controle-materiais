package com.plano.controlemateriais.obras;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public final class ResultadoInstalacao extends BroadcastReceiver {
    @Override public void onReceive(Context context,Intent resultado){
        if((context.getPackageName()+".INSTALAR").equals(resultado.getAction()))Atualizacao.resultado(resultado);
    }
}
