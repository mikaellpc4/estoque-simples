import { useEffect, useState } from "react";
import { Loader2, Pencil, UserPlus } from "lucide-react";
import { Button } from "./ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import { Input } from "./ui/input";
import { RequiredLabel } from "./ui/required-label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { TableSkeleton } from "./ui/table-skeleton";

interface AppUser {
  id: string;
  name: string;
  email: string;
  createdAt: string;
}

export function UserManager({
  messages,
}: {
  messages: Record<string, string>;
}) {
  const t = (key: string) => messages[key] || key;
  const [users, setUsers] = useState<AppUser[]>([]);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [listLoading, setListLoading] = useState(true);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setName("");
    setEmail("");
    setPassword("");
    setEditingId(null);
    setError("");
    setSuccess("");
  };

  useEffect(() => {
    let isCurrent = true;

    const loadUsers = async () => {
      setListLoading(true);
      setError("");
      try {
        const response = await fetch("/api/users");
        if (!response.ok) throw new Error("Failed to fetch users");
        const data = (await response.json()) as AppUser[];
        if (isCurrent) setUsers(data);
      } catch {
        if (isCurrent) setError(t("users.error"));
      } finally {
        if (isCurrent) setListLoading(false);
      }
    };

    loadUsers();

    return () => {
      isCurrent = false;
    };
  }, []);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setSuccess("");

    if (!name.trim() || !email.trim() || (!editingId && !password)) {
      setError(t("users.required"));
      return;
    }
    if (password && password.length < 4) {
      setError(t("users.password_min"));
      return;
    }

    setLoading(true);
    try {
      const body: Record<string, string> = {
        name: name.trim(),
        email: email.trim(),
      };
      if (password) body.password = password;
      if (editingId) body.id = editingId;

      const response = await fetch("/api/users", {
        method: editingId ? "PUT" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await response.json();

      if (!response.ok) {
        setError(
          response.status === 409 ? t("users.email_exists") : data.error || t("users.error"),
        );
        return;
      }

      if (editingId) {
        setUsers((current) =>
          current.map((user) => (user.id === editingId ? data : user)),
        );
        setSuccess(t("users.updated"));
      } else {
        setUsers((current) => [...current, data]);
        setSuccess(t("users.created"));
      }
      resetForm();
    } catch {
      setError(t("users.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (user: AppUser) => {
    setEditingId(user.id);
    setName(user.name);
    setEmail(user.email);
    setPassword("");
    setError("");
    setSuccess("");
    scrollToTop();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? t("users.edit_title") : t("users.create_title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div className="space-y-2">
                <RequiredLabel htmlFor="user-name">{t("users.name")}</RequiredLabel>
                <Input
                  id="user-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  placeholder={t("users.name_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel htmlFor="user-email">{t("auth.email")}</RequiredLabel>
                <Input
                  id="user-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder={t("auth.email_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel htmlFor="user-password">{t("auth.password")}</RequiredLabel>
                <Input
                  id="user-password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={
                    editingId
                      ? t("users.password_edit_placeholder")
                      : t("users.password_placeholder")
                  }
                  disabled={loading}
                />
              </div>
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            {success && <p className="text-sm text-green-600">{success}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {loading ? (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                ) : editingId ? (
                  <Pencil className="mr-2 h-4 w-4" />
                ) : (
                  <UserPlus className="mr-2 h-4 w-4" />
                )}
                {loading
                  ? t("common.saving")
                  : editingId
                    ? t("common.save")
                    : t("users.create")}
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={resetForm}
                  disabled={loading}
                >
                  {t("common.cancel")}
                </Button>
              )}
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0 overflow-x-auto">
          {listLoading ? (
            <TableSkeleton
              columns={[
                { width: "minmax(12rem, 1fr)" },
                { width: "minmax(14rem, 1.2fr)", className: "font-mono" },
                { width: "10rem" },
                { width: "7rem", actions: true },
              ]}
            />
          ) : users.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              {t("common.no_data")}
            </p>
          ) : (
            <>
              <div className="grid gap-3 p-3 md:hidden">
                {users.map((user) => (
                  <div key={user.id} className="rounded-md border p-3">
                    <p className="font-medium">{user.name}</p>
                    <p className="mt-1 break-all font-mono text-xs text-muted-foreground">
                      {user.email}
                    </p>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {t("users.created_at")}:{" "}
                      {new Date(user.createdAt).toLocaleString()}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-3 w-full gap-2"
                      onClick={() => handleEdit(user)}
                      disabled={loading}
                    >
                      <Pencil className="h-4 w-4" />
                      {t("common.edit")}
                    </Button>
                  </div>
                ))}
              </div>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("users.name")}</TableHead>
                      <TableHead>{t("auth.email")}</TableHead>
                      <TableHead>{t("users.created_at")}</TableHead>
                      <TableHead className="w-28 text-right">
                        {t("category.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {users.map((user) => (
                      <TableRow key={user.id}>
                        <TableCell>{user.name}</TableCell>
                        <TableCell className="font-mono text-xs">
                          {user.email}
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          {new Date(user.createdAt).toLocaleString()}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end">
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleEdit(user)}
                              disabled={loading}
                            >
                              <Pencil className="h-4 w-4" />
                              {t("common.edit")}
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
