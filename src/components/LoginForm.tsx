import { useState } from "react";
import { LogIn, Loader2 } from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { RequiredLabel } from "./ui/required-label";

export function LoginForm({
  messages,
  lang,
}: {
  messages: Record<string, string>;
  lang: string;
}) {
  const t = (key: string) => messages[key] || key;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (!email.trim()) {
        setError(t("auth.email_required"));
        return;
      }
      if (!password) {
        setError(t("auth.password_required"));
        return;
      }

      const response = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(response.status === 401 ? t("auth.invalid_credentials") : t("auth.login_error"));
        return;
      }

      window.location.href = `/${lang}/`;
    } catch {
      setError(t("auth.login_error"));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-md">
      <Card>
        <CardHeader>
          <CardTitle>{t("auth.login_title")}</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-2">
              <RequiredLabel htmlFor="login-email">{t("auth.email")}</RequiredLabel>
              <Input
                id="login-email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                placeholder={t("auth.email_placeholder")}
                disabled={loading}
              />
            </div>
            <div className="space-y-2">
              <RequiredLabel htmlFor="login-password">{t("auth.password")}</RequiredLabel>
              <Input
                id="login-password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder={t("auth.password_placeholder")}
                disabled={loading}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button type="submit" className="w-full" disabled={loading}>
              {loading ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              ) : (
                <LogIn className="mr-2 h-4 w-4" />
              )}
              {loading ? t("auth.signing_in") : t("auth.sign_in")}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
