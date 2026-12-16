import { useEffect } from "react";
import { useNavigate, useLocation } from "react-router";
import { useAuth } from "./useAuth";

export function useRequireUser() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const { pathname, search, hash } = useLocation();

  useEffect(() => {
    if (!loading && !user) {
      navigate("/login", { replace: true, state: { returnTo: { pathname, search, hash } } });
    }
  }, [user, loading, navigate, pathname, search, hash]);

  return user;
}
