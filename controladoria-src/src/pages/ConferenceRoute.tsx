import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import Home from "./Home";
import { carregarAcesso, type SessaoControladoria } from "@/_core/hooks/useAuth";

const ASSET_BASE = import.meta.env.BASE_URL;

export default function ConferenceRoute() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [sessao, setSessao] = useState<SessaoControladoria | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [loginError, setLoginError] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (ocupado) return;
    setOcupado(true);
    setLoginError(false);
    setPassword("");
    try {
      const acesso = await carregarAcesso();
      const atual = await acesso.entrar("controladoria", login, password);
      if (atual?.area !== "controladoria" || acesso.atual() !== atual) throw new Error();
      setLogin("");
      setSessao(atual);
    } catch {
      setLoginError(true);
    } finally {
      setOcupado(false);
    }
  };
  const sair = async () => {
    setSessao(null);
    try { await (await carregarAcesso()).sair(); }
    finally { window.location.replace("/controle-materiais/"); }
  };
  if (sessao) return <Home nome={sessao.nome} sair={sair} />;

  return (
    <div className="auth-page auth-gate-page controladoria-password-page">
      <header className="auth-topbar">
        <div className="brand-lockup brand-lockup-controladoria">
          <img className="brand-logo" src={`${ASSET_BASE}assets/planoeplano-logo.png`} alt="Plano & Plano" />
          <span className="brand-separator" aria-hidden="true" />
          <div className="brand-copy"><strong>CONTROLADORIA</strong><span>CONFERÊNCIA ASSISTIDA</span></div>
        </div>
        <div className="auth-context"><LockKeyhole size={14} /> Acesso da Controladoria</div>
      </header>

      <main className="auth-gate-wrap">
        <section className="auth-card auth-gate-card" aria-labelledby="controladoria-access-title">
          <div className="auth-card-mark"><LockKeyhole size={20} /></div>
          <span className="auth-status">ACESSO INDEPENDENTE</span>
          <h1 id="controladoria-access-title">Entrar na Controladoria</h1>
          <p className="auth-card-copy">Entre com seu e-mail individual e sua senha para abrir a conferência.</p>

          <div className="controladoria-signature">
            <span>Criação e desenvolvimento</span>
            <strong>Gustavo Mingas</strong>
            <small>Gestão com propósito e excelência</small>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="controladoria-login">E-mail individual</label>
            <input
              id="controladoria-login"
              type="email"
              value={login}
              onChange={(event) => {
                setLogin(event.target.value);
                setLoginError(false);
              }}
              autoComplete="username"
              autoFocus
              required
            />
            <label htmlFor="controladoria-password">Senha</label>
            <input
              id="controladoria-password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setLoginError(false);
              }}
              autoComplete="current-password"
              required
              aria-describedby={loginError ? "controladoria-login-error" : undefined}
            />
            {loginError && <p className="auth-feedback auth-feedback-error" id="controladoria-login-error" role="alert">Acesso não autorizado. Confira sua conta e a conexão.</p>}
            <button className="button button-primary auth-submit" disabled={ocupado} type="submit">
              <span>Acessar Conferência</span><ArrowRight size={15} />
            </button>
          </form>

          <a className="button button-quiet auth-back-link" href="/controle-materiais/">Voltar para o login da Vila Ema</a>
        </section>
      </main>

      <footer className="auth-footer"><span>CONTROLADORIA</span><span>Área de conferência assistida</span></footer>
    </div>
  );
}
