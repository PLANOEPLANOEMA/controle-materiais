import { useEffect } from "react";
import Home from "./Home";
import { useAuth } from "../_core/hooks/useAuth";

export default function ConferenceRoute() {
  const auth = useAuth();

  useEffect(() => {
    if (!auth.isAuthenticated) {
      window.location.replace("/controle-materiais/");
    }
  }, [auth.isAuthenticated]);

  return auth.isAuthenticated ? <Home /> : null;
}
