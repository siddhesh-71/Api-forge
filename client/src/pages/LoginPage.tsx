import { Navigate, useSearchParams } from "react-router-dom";
import { AuthForm } from "@/components/auth/AuthForm";
import { useAuth } from "@/context/AuthContext";

export function LoginPage() {
  const { user, loading } = useAuth();
  const [params] = useSearchParams();
  const rawNext = params.get("next");
  const nextPath = rawNext && rawNext.startsWith("/") && !rawNext.startsWith("//") ? rawNext : "/dashboard";

  if (!loading && user) {
    return <Navigate to={nextPath} replace />;
  }

  return <AuthForm mode="login" nextPath={nextPath} />;
}
