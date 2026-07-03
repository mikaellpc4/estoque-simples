import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { RequiredLabel } from "./ui/required-label";
import { Loader2, Pencil, Trash2 } from "lucide-react";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "./ui/table";
import { TableSkeleton } from "./ui/table-skeleton";

interface Category {
  id: string;
  code: string;
  name: string;
  description: string | null;
}

export function CategoryManager({
  messages,
  editId,
}: {
  messages: Record<string, string>;
  editId: string | null;
}) {
  const t = (key: string) => messages[key] || key;
  const [categories, setCategories] = useState<Category[]>([]);
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setCode("");
    setName("");
    setDescription("");
    setEditingId(null);
    setError("");
    setSuccess("");
  };

  useEffect(() => {
    let isCurrent = true;

    const loadCategories = async () => {
      setListLoading(true);
      setError("");
      try {
        const res = await fetch("/api/categories");
        if (!res.ok) throw new Error("Failed to fetch categories");
        const data = (await res.json()) as Category[];
        if (!isCurrent) return;

        setCategories(data);
        if (editId) {
          const category = data.find((item) => item.id === editId);
          if (category) {
            setCode(category.code);
            setName(category.name);
            setDescription(category.description ?? "");
            setEditingId(category.id);
          }
        }
      } catch {
        if (isCurrent) setError(t("category.error"));
      } finally {
        if (isCurrent) setListLoading(false);
      }
    };

    loadCategories();

    return () => {
      isCurrent = false;
    };
  }, [editId]);

  const handleCancel = () => {
    resetForm();
    window.location.href = window.location.pathname;
  };

  const handleEdit = (id: string) => {
    const category = categories.find((item) => item.id === id);
    if (!category) return;

    setCode(category.code);
    setName(category.name);
    setDescription(category.description ?? "");
    setEditingId(category.id);
    window.history.replaceState(null, "", `${window.location.pathname}?id=${id}`);
    scrollToTop();
  };

  const getCategoryError = (status: number) => {
    if (status === 409) return t("category.code_unique");
    if (status === 404) return t("category.not_found");
    return t("category.error");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!code.trim()) {
      setError(t("category.code_required"));
      return;
    }
    if (!name.trim()) {
      setError(t("category.name_required"));
      return;
    }

    setLoading(true);
    try {
      const method = editingId ? "PUT" : "POST";
      const body: Record<string, string> = {
        code: code.trim(),
        name: name.trim(),
        description: description.trim(),
      };
      if (editingId) body.id = editingId;

      const res = await fetch("/api/categories", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(getCategoryError(res.status));
        setLoading(false);
        return;
      }

      if (editingId) {
        setCategories((prev) =>
          prev.map((c) => (c.id === editingId ? data : c)),
        );
        setSuccess(t("category.created"));
      } else {
        setCategories((prev) => [...prev, data]);
        setSuccess(t("category.created"));
      }
      resetForm();
    } catch {
      setError(t("category.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (category: Category) => {
    const confirmed = window.confirm(
      `${t("common.confirm_delete")} "${category.name}"?`,
    );
    if (!confirmed) return;

    setDeletingId(category.id);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/categories?id=${category.id}`, { method: "DELETE" });
      if (res.ok) {
        setCategories((prev) => prev.filter((c) => c.id !== category.id));
        if (editingId === category.id) resetForm();
        setSuccess(t("category.deleted"));
      } else {
        setError(getCategoryError(res.status));
      }
    } catch {
      setError(t("category.error"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? t("common.edit") : t("category.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <RequiredLabel htmlFor="cat-code">{t("category.code")}</RequiredLabel>
                <Input
                  id="cat-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={t("category.code_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel htmlFor="cat-name">{t("category.name")}</RequiredLabel>
                <Input
                  id="cat-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("category.name_placeholder")}
                  disabled={loading}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="cat-description">{t("category.description")}</Label>
              <Input
                id="cat-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("category.description_placeholder")}
                disabled={loading}
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            {success && <p className="text-sm text-green-600">{success}</p>}
            <div className="flex gap-2">
              <Button type="submit" disabled={loading}>
                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                {loading
                  ? t("common.saving")
                  : editingId
                    ? t("common.save")
                    : t("category.add")}
              </Button>
              {editingId && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCancel}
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
                { width: "9rem", className: "font-mono" },
                { width: "minmax(11rem, 1fr)" },
                { width: "minmax(16rem, 1.4fr)" },
                { width: "10rem", actions: true },
              ]}
            />
          ) : categories.length === 0 ? (
            <p className="p-6 text-muted-foreground text-sm">
              {t("common.no_data")}
            </p>
          ) : (
            <>
              <div className="grid gap-3 p-3 md:hidden">
                {categories.map((cat) => (
                  <div key={cat.id} className="rounded-md border p-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{cat.name}</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {cat.code}
                      </p>
                      <p className="mt-2 text-sm text-muted-foreground">
                        {cat.description || "-"}
                      </p>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleEdit(cat.id)}
                        disabled={deletingId === cat.id}
                        aria-label={`${t("common.edit")} ${cat.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                        {t("common.edit")}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleDelete(cat)}
                        disabled={deletingId === cat.id}
                        aria-label={`${t("common.delete")} ${cat.name}`}
                      >
                        {deletingId === cat.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Trash2 className="h-4 w-4" />
                        )}
                        {t("common.delete")}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("category.code")}</TableHead>
                      <TableHead>{t("category.name")}</TableHead>
                      <TableHead>{t("category.description")}</TableHead>
                      <TableHead className="w-40 text-right">
                        {t("category.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {categories.map((cat) => (
                      <TableRow key={cat.id}>
                        <TableCell className="font-mono">{cat.code}</TableCell>
                        <TableCell>{cat.name}</TableCell>
                        <TableCell className="text-sm text-muted-foreground">
                          {cat.description || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleEdit(cat.id)}
                              disabled={deletingId === cat.id}
                              aria-label={`${t("common.edit")} ${cat.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                              {t("common.edit")}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleDelete(cat)}
                              disabled={deletingId === cat.id}
                              aria-label={`${t("common.delete")} ${cat.name}`}
                            >
                              {deletingId === cat.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <Trash2 className="h-4 w-4" />
                              )}
                              {t("common.delete")}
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
