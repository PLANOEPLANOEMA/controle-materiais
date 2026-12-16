import { useEffect, useState } from "react";

export type VilaEmaSession = {
  username?: string;
  nome?: string;
  name?: string;
  email?: string;
  role?: string;
  loginAt?: string;
};

const SESSION_KEY = "plano_session_auth_v2";

function readSession(): VilaEmaSession | null {
  try {
    const session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null") as VilaEmaSession | null;
    return session && typeof session.role === "string" ? session : null;
  } catch {
    return null;
  }
}

export function useAuth() {
  const [user, setUser] = useState<VilaEmaSession | null>(() => readSession());

  useEffect(() => {
    const refresh = () => setUser(readSession());
    window.addEventListener("storage", refresh);
    window.addEventListener("focus", refresh);
    return () => {
      window.removeEventListener("storage", refresh);
      window.removeEventListener("focus", refresh);
    };
  }, []);

  return {
    user,
    loading: false,
    error: null,
    isAuthenticated: Boolean(user),
    refresh: () => setUser(readSession()),
    logout: async () => {
      window.location.replace("/controle-materiais/");
    },
  };
}
