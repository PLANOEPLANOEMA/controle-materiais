// O módulo é o mesmo usado na raiz. O Vite não deve empacotar a configuração.
export type SessaoControladoria = {
  nome: string;
  area: "controladoria";
  role: "controladoria";
};
type Acesso = {
  entrar: (area: "controladoria", email: string, senha: string) => Promise<SessaoControladoria>;
  sair: () => Promise<void>;
  atual: () => SessaoControladoria | null;
};
export async function carregarAcesso(): Promise<Acesso> {
  const raiz = new URL(import.meta.env.BASE_URL, location.origin);
  const modulo = new URL("../acesso.js", raiz);
  if (modulo.origin !== location.origin) throw new Error("Origem inválida");
  return import(/* @vite-ignore */ modulo.href);
}
