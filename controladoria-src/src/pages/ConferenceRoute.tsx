import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, LockKeyhole, ShieldAlert } from "lucide-react";
import Home from "./Home";
import { useAuth } from "../_core/hooks/useAuth";

const ACCESS_PASSWORD = "Cont@123";
const ASSET_BASE = import.meta.env.BASE_URL;

export default function ConferenceRoute() {
  const auth = useAuth();
  const [password, setPassword] = useState("");
  const [unlocked, setUnlocked] = useState(false);
  const [passwordError, setPasswordError] = useState(false);
  const isAdmin = auth.user?.role === "admin";

  useEffect(() => {
    if (!isAdmin) {
      window.location.replace("/controle-materiais/");
    }
  }, [isAdmin]);

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (password === ACCESS_PASSWORD) {
      setPasswordError(false);
      setPassword("");
      setUnlocked(true);
      return;
    }
    setPassword("");
    setPasswordError(true);
  };

  if (!isAdmin) return null;
  if (unlocked) return <Home />;

  return (
    <div className="auth-page auth-gate-page controladoria-password-page">
      <header className="auth-topbar">
        <div className="brand-lockup brand-lockup-controladoria">
          <img className="brand-logo" src={`${ASSET_BASE}assets/planoeplano-logo.png`} alt="Plano & Plano" />
          <span className="brand-separator" aria-hidden="true" />
          <div className="brand-copy"><strong>CONTROLADORIA</strong><span>CONFERÊNCIA ASSISTIDA</span></div>
        </div>
        <div className="auth-context"><LockKeyhole size={14} /> Sessão de administrador</div>
      </header>

      <main className="auth-gate-wrap">
        <section className="auth-card auth-gate-card" aria-labelledby="controladoria-access-title">
          <div className="auth-card-mark"><LockKeyhole size={20} /></div>
          <span className="auth-status">CONTROLE DE ACESSO</span>
          <h1 id="controladoria-access-title">Acesso à Controladoria</h1>
          <p className="auth-card-copy">Digite a senha para abrir a tela de conferência.</p>

          <form className="auth-form" onSubmit={handleSubmit}>
            <label htmlFor="controladoria-password">Senha de acesso</label>
            <input
              id="controladoria-password"
              type="password"
              value={password}
              onChange={(event) => {
                setPassword(event.target.value);
                setPasswordError(false);
              }}
              autoComplete="off"
              autoFocus
              required
              aria-describedby={passwordError ? "controladoria-password-error" : undefined}
            />
            {passwordError && <p className="auth-feedback auth-feedback-error" id="controladoria-password-error" role="alert">Senha incorreta. Tente novamente.</p>}
            <button className="button button-primary auth-submit" type="submit">
              <span>Entrar na conferência</span><ArrowRight size={15} />
            </button>
          </form>

          <a className="button button-quiet auth-back-link" href="/controle-materiais/">Voltar para a Vila Ema</a>
          <p className="auth-footnote"><ShieldAlert size={14} /><span>Acesso visual no navegador; não substitui permissões de segurança no servidor.</span></p>
        </section>
      </main>

      <footer className="auth-footer"><span>CONTROLADORIA · VILA EMA</span><span>Acesso disponível apenas para administração</span></footer>
    </div>
  );
}
