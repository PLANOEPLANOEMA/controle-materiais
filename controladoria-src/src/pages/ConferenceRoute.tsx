import { useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole } from "lucide-react";
import Home from "./Home";

const CONTROLADORIA_LOGIN = "controladoria";
const CONTROLADORIA_PASSWORD = "Cont@123";
const ASSET_BASE = import.meta.env.BASE_URL;

export default function ConferenceRoute() {
  const [login, setLogin] = useState("");
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [loginError, setLoginError] = useState(false);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validLogin = login.trim().toLowerCase() === CONTROLADORIA_LOGIN;
    if (validLogin && password === CONTROLADORIA_PASSWORD) {
      setLoginError(false);
      setLogin("");
      setPassword("");
      setUnlocked(true);
      return;
    }
    setLogin("");
    setPassword("");
    setLoginError(true);
  };

  if (unlocked) return <Home />;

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
          <p className="auth-card-copy">Informe o login e a senha da Controladoria para abrir a conferência.</p>

          <div className="controladoria-signature">
            <span>Criação e desenvolvimento</span>
            <strong>ADM Gustavo Mingas</strong>
            <small>Gestão com propósito e excelência</small>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="controladoria-login">Login</label>
            <input
              id="controladoria-login"
              type="text"
              value={login}
              onChange={(event) => {
                setLogin(event.target.value);
                setLoginError(false);
              }}
              autoComplete="off"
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
              autoComplete="off"
              required
              aria-describedby={loginError ? "controladoria-login-error" : undefined}
            />
            {loginError && <p className="auth-feedback auth-feedback-error" id="controladoria-login-error" role="alert">Login ou senha incorretos. Tente novamente.</p>}
            <button className="button button-primary auth-submit" type="submit">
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
