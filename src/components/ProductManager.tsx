import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { RequiredLabel } from "./ui/required-label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "./ui/select";
import { SelectItem } from "./ui/SelectItem";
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
}
interface Product {
  id: string;
  code: string;
  name: string;
  description: string | null;
  unit: string | null;
  minimumStock: number;
  location: string | null;
  categoryId: string | null;
  categoryName: string | null;
}
interface Movement {
  productId: string;
  quantity: number;
  type: "ENTRADA" | "SAIDA";
}

export function ProductManager({
  messages,
  editId,
}: {
  messages: Record<string, string>;
  editId: string | null;
}) {
  const t = (key: string) => messages[key] || key;
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [stockByProduct, setStockByProduct] = useState<Record<string, number>>({});
  const [code, setCode] = useState("");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [unit, setUnit] = useState("");
  const [minimumStock, setMinimumStock] = useState("0");
  const [location, setLocation] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const noCategoryValue = "__none__";

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setCode("");
    setName("");
    setDescription("");
    setUnit("");
    setMinimumStock("0");
    setLocation("");
    setCategoryId("");
    setEditingId(null);
    setError("");
    setSuccess("");
  };

  const fillForm = (product: Product) => {
    setCode(product.code);
    setName(product.name);
    setDescription(product.description ?? "");
    setUnit(product.unit ?? "");
    setMinimumStock(String(product.minimumStock ?? 0));
    setLocation(product.location ?? "");
    setCategoryId(product.categoryId ?? "");
    setEditingId(product.id);
  };

  useEffect(() => {
    let isCurrent = true;

    const loadPageData = async () => {
      setListLoading(true);
      setCategoriesLoading(true);
      setError("");
      try {
        const [productsRes, categoriesRes, movementsRes] = await Promise.all([
          fetch("/api/products"),
          fetch("/api/categories"),
          fetch("/api/movements"),
        ]);
        if (!productsRes.ok || !categoriesRes.ok || !movementsRes.ok) {
          throw new Error("Failed to fetch product page data");
        }

        const [productsData, categoriesData, movementsData] = (await Promise.all([
          productsRes.json(),
          categoriesRes.json(),
          movementsRes.json(),
        ])) as [Product[], Category[], Movement[]];
        if (!isCurrent) return;

        setProducts(productsData);
        setCategories(categoriesData);
        setStockByProduct(
          movementsData.reduce<Record<string, number>>((acc, movement) => {
            const sign = movement.type === "ENTRADA" ? 1 : -1;
            acc[movement.productId] =
              (acc[movement.productId] ?? 0) + sign * movement.quantity;
            return acc;
          }, {}),
        );
        if (editId) {
          const product = productsData.find((item) => item.id === editId);
          if (product) fillForm(product);
        }
      } catch {
        if (isCurrent) setError(t("product.error"));
      } finally {
        if (isCurrent) {
          setListLoading(false);
          setCategoriesLoading(false);
        }
      }
    };

    loadPageData();

    return () => {
      isCurrent = false;
    };
  }, [editId]);

  const handleCancel = () => {
    resetForm();
    window.location.href = window.location.pathname;
  };

  const handleEdit = (id: string) => {
    const product = products.find((item) => item.id === id);
    if (!product) return;

    fillForm(product);
    window.history.replaceState(null, "", `${window.location.pathname}?id=${id}`);
    scrollToTop();
  };

  const getProductError = (status: number) => {
    if (status === 409) return t("product.code_unique");
    if (status === 404) return t("product.not_found");
    return t("product.error");
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!code.trim()) {
      setError(t("product.code_required"));
      return;
    }
    if (!name.trim()) {
      setError(t("product.name_required"));
      return;
    }
    setLoading(true);
    try {
      const method = editingId ? "PUT" : "POST";
      const body: Record<string, string | null> = {
        code: code.trim(),
        name: name.trim(),
        categoryId: categoryId || null,
        description: description.trim(),
        unit: unit.trim(),
        minimumStock,
        location: location.trim(),
      };
      if (editingId) body.id = editingId;

      const res = await fetch("/api/products", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(getProductError(res.status));
        setLoading(false);
        return;
      }

      const category = categories.find((c) => c.id === data.categoryId);
      const productWithName = {
        ...data,
        categoryName: category?.name ?? null,
      };

      if (editingId) {
        setProducts((prev) =>
          prev.map((p) => (p.id === editingId ? productWithName : p)),
        );
      } else {
        setProducts((prev) => [...prev, productWithName]);
      }
      setSuccess(t("product.created"));
      resetForm();
    } catch {
      setError(t("product.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (product: Product) => {
    const confirmed = window.confirm(
      `${t("common.confirm_delete")} "${product.name}"?`,
    );
    if (!confirmed) return;

    setDeletingId(product.id);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/products?id=${product.id}`, { method: "DELETE" });
      if (res.ok) {
        setProducts((prev) => prev.filter((p) => p.id !== product.id));
        if (editingId === product.id) resetForm();
        setSuccess(t("product.deleted"));
      } else {
        setError(getProductError(res.status));
      }
    } catch {
      setError(t("product.error"));
    } finally {
      setDeletingId(null);
    }
  };

  const isAtOrBelowMinimum = (product: Product) =>
    product.minimumStock > 0 &&
    (stockByProduct[product.id] ?? 0) <= product.minimumStock;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? t("common.edit") : t("product.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="space-y-2">
                <RequiredLabel htmlFor="prod-code">{t("product.code")}</RequiredLabel>
                <Input
                  id="prod-code"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  placeholder={t("product.code_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel htmlFor="prod-name">{t("product.name")}</RequiredLabel>
                <Input
                  id="prod-name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={t("product.name_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label>{t("product.category")}</Label>
                <Select
                  value={categoryId || noCategoryValue}
                  onValueChange={(value) =>
                    setCategoryId(value === noCategoryValue ? "" : value)
                  }
                  disabled={loading || categoriesLoading}
                >
                  <SelectTrigger>
                    <SelectValue
                      placeholder={t("product.select_category")}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={noCategoryValue}>
                      {t("product.no_category")}
                    </SelectItem>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.code} - {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
              <div className="space-y-2">
                <Label htmlFor="prod-unit">{t("product.unit")}</Label>
                <Input
                  id="prod-unit"
                  value={unit}
                  onChange={(e) => setUnit(e.target.value)}
                  placeholder={t("product.unit_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="prod-minimum-stock">
                  {t("product.minimum_stock")}
                </Label>
                <Input
                  id="prod-minimum-stock"
                  type="number"
                  min="0"
                  value={minimumStock}
                  onChange={(e) => setMinimumStock(e.target.value)}
                  placeholder="0"
                  disabled={loading}
                />
              </div>
              <div className="space-y-2 sm:col-span-2">
                <Label htmlFor="prod-location">{t("product.location")}</Label>
                <Input
                  id="prod-location"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder={t("product.location_placeholder")}
                  disabled={loading}
                />
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="prod-description">{t("product.description")}</Label>
              <Input
                id="prod-description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={t("product.description_placeholder")}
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
                    : t("product.add")}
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
                { width: "8rem", className: "font-mono" },
                { width: "minmax(12rem, 1.2fr)" },
                { width: "minmax(10rem, 1fr)" },
                { width: "6rem" },
                { width: "8rem", className: "font-mono" },
                { width: "8rem", className: "font-mono" },
                { width: "minmax(10rem, 1fr)" },
                { width: "10rem", actions: true },
              ]}
            />
          ) : products.length === 0 ? (
            <p className="p-6 text-muted-foreground text-sm">
              {t("common.no_data")}
            </p>
          ) : (
            <>
              <div className="grid gap-3 p-3 md:hidden">
                {products.map((prod) => (
                  <div key={prod.id} className="rounded-md border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-medium">{prod.name}</p>
                        <p className="mt-1 font-mono text-xs text-muted-foreground">
                          {prod.code}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-xs text-muted-foreground">
                          {t("product.current_stock")}
                        </p>
                        <p
                          className={
                            isAtOrBelowMinimum(prod)
                              ? "font-mono font-semibold text-destructive"
                              : "font-mono font-semibold"
                          }
                        >
                          {stockByProduct[prod.id] ?? 0}
                        </p>
                      </div>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("product.minimum_stock")}
                        </dt>
                        <dd className="font-mono">{prod.minimumStock}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("product.category")}
                        </dt>
                        <dd className="break-words">{prod.categoryName ?? "-"}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("product.unit")}
                        </dt>
                        <dd className="break-words">{prod.unit || "-"}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("product.location")}
                        </dt>
                        <dd className="break-words">{prod.location || "-"}</dd>
                      </div>
                    </dl>
                    {prod.description && (
                      <p className="mt-3 text-sm text-muted-foreground">
                        {prod.description}
                      </p>
                    )}
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleEdit(prod.id)}
                        disabled={deletingId === prod.id}
                        aria-label={`${t("common.edit")} ${prod.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                        {t("common.edit")}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleDelete(prod)}
                        disabled={deletingId === prod.id}
                        aria-label={`${t("common.delete")} ${prod.name}`}
                      >
                        {deletingId === prod.id ? (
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
                      <TableHead>{t("product.code")}</TableHead>
                      <TableHead>{t("product.name")}</TableHead>
                      <TableHead>{t("product.category")}</TableHead>
                      <TableHead>{t("product.unit")}</TableHead>
                      <TableHead>{t("product.current_stock")}</TableHead>
                      <TableHead>{t("product.minimum_stock")}</TableHead>
                      <TableHead>{t("product.location")}</TableHead>
                      <TableHead className="w-40 text-right">
                        {t("product.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {products.map((prod) => (
                      <TableRow key={prod.id}>
                        <TableCell className="font-mono">{prod.code}</TableCell>
                        <TableCell>
                          <div className="font-medium">{prod.name}</div>
                          {prod.description && (
                            <div className="text-xs text-muted-foreground">
                              {prod.description}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>{prod.categoryName ?? "-"}</TableCell>
                        <TableCell>{prod.unit || "-"}</TableCell>
                        <TableCell
                          className={
                            isAtOrBelowMinimum(prod)
                              ? "font-mono font-semibold text-destructive"
                              : "font-mono"
                          }
                        >
                          {stockByProduct[prod.id] ?? 0}
                        </TableCell>
                        <TableCell className="font-mono">{prod.minimumStock}</TableCell>
                        <TableCell>{prod.location || "-"}</TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleEdit(prod.id)}
                              disabled={deletingId === prod.id}
                              aria-label={`${t("common.edit")} ${prod.name}`}
                            >
                              <Pencil className="h-4 w-4" />
                              {t("common.edit")}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleDelete(prod)}
                              disabled={deletingId === prod.id}
                              aria-label={`${t("common.delete")} ${prod.name}`}
                            >
                              {deletingId === prod.id ? (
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
