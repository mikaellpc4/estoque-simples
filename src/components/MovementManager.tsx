import { useEffect, useState } from "react";
import { Card, CardHeader, CardTitle, CardContent } from "./ui/card";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Label } from "./ui/label";
import { RequiredLabel } from "./ui/required-label";
import { Select, SelectContent, SelectTrigger, SelectValue } from "./ui/select";
import { SelectItem } from "./ui/SelectItem";
import { Badge } from "./ui/badge";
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

interface Product {
  id: string;
  code: string;
  name: string;
}
interface Movement {
  id: string;
  document: string;
  productId: string;
  productName: string;
  customerName: string;
  responsibleName: string | null;
  movementDate: string | null;
  quantity: number;
  type: "ENTRADA" | "SAIDA";
  notes: string | null;
  createdAt: string;
}

function getTodayDateInputValue() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function getDateInputValue(value: string | null) {
  if (!value) return getTodayDateInputValue();
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return getTodayDateInputValue();

  const year = date.getUTCFullYear();
  const month = String(date.getUTCMonth() + 1).padStart(2, "0");
  const day = String(date.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function MovementManager({
  messages,
  editId,
}: {
  messages: Record<string, string>;
  editId: string | null;
}) {
  const t = (key: string) => messages[key] || key;
  const [movements, setMovements] = useState<Movement[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [document, setDocument] = useState("");
  const [movementDate, setMovementDate] = useState(getTodayDateInputValue);
  const [productId, setProductId] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [type, setType] = useState<"ENTRADA" | "SAIDA">("ENTRADA");
  const [notes, setNotes] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [listLoading, setListLoading] = useState(true);
  const [productsLoading, setProductsLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const resetForm = () => {
    setDocument("");
    setMovementDate(getTodayDateInputValue());
    setProductId("");
    setCustomerName("");
    setQuantity("");
    setType("ENTRADA");
    setNotes("");
    setEditingId(null);
    setError("");
    setSuccess("");
  };

  const fillForm = (movement: Movement) => {
    setDocument(movement.document);
    setMovementDate(getDateInputValue(movement.movementDate));
    setProductId(movement.productId);
    setCustomerName(movement.customerName);
    setQuantity(String(movement.quantity));
    setType(movement.type);
    setNotes(movement.notes ?? "");
    setEditingId(movement.id);
  };

  useEffect(() => {
    let isCurrent = true;

    const loadPageData = async () => {
      setListLoading(true);
      setProductsLoading(true);
      setError("");
      try {
        const [movementsRes, productsRes] = await Promise.all([
          fetch("/api/movements"),
          fetch("/api/products"),
        ]);
        if (!movementsRes.ok || !productsRes.ok) {
          throw new Error("Failed to fetch movement page data");
        }

        const [movementsData, productsData] = (await Promise.all([
          movementsRes.json(),
          productsRes.json(),
        ])) as [Movement[], Product[]];
        if (!isCurrent) return;

        setMovements(movementsData);
        setProducts(productsData);
        if (editId) {
          const movement = movementsData.find((item) => item.id === editId);
          if (movement) fillForm(movement);
        }
      } catch {
        if (isCurrent) setError(t("movement.error"));
      } finally {
        if (isCurrent) {
          setListLoading(false);
          setProductsLoading(false);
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
    const movement = movements.find((item) => item.id === id);
    if (!movement) return;

    fillForm(movement);
    window.history.replaceState(
      null,
      "",
      `${window.location.pathname}?id=${id}`,
    );
    scrollToTop();
  };

  const getMovementError = (status: number) => {
    if (status === 422) return t("movement.insufficient_stock");
    if (status === 409) return t("movement.document_unique");
    if (status === 404) return t("movement.not_found");
    return t("movement.error");
  };

  const getCurrentStock = (
    selectedProductId: string,
    ignoredMovementId?: string | null,
  ) =>
    movements.reduce((stock, movement) => {
      if (
        movement.productId !== selectedProductId ||
        movement.id === ignoredMovementId
      ) {
        return stock;
      }

      return (
        stock +
        (movement.type === "ENTRADA" ? movement.quantity : -movement.quantity)
      );
    }, 0);

  const formatDate = (value: string | null) => {
    const date = value ? new Date(value) : new Date();
    return Number.isNaN(date.getTime())
      ? "-"
      : date.toLocaleDateString(undefined, { timeZone: "UTC" });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!productId) {
      setError(t("movement.product_required"));
      return;
    }
    if (!movementDate) {
      setError(t("movement.date_required"));
      return;
    }
    if (!quantity || parseInt(quantity) <= 0) {
      setError(t("movement.quantity_positive"));
      return;
    }

    const parsedQuantity = parseInt(quantity);
    const currentStock = getCurrentStock(productId, editingId);
    if (type === "SAIDA" && parsedQuantity > currentStock) {
      const message = t("movement.insufficient_stock")
        .replace("{current}", String(currentStock))
        .replace("{requested}", String(parsedQuantity));
      window.alert(message);
      setError(message);
      return;
    }

    setLoading(true);
    try {
      const method = editingId ? "PUT" : "POST";
      const movementDocument =
        document.trim().length > 0 ? document.trim : null;
      const body: Record<string, unknown> = {
        document: movementDocument,
        movementDate,
        productId,
        customerName: customerName.trim(),
        quantity: parsedQuantity,
        type,
        notes: notes.trim(),
      };
      if (editingId) body.id = editingId;

      const res = await fetch("/api/movements", {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(getMovementError(res.status));
        setLoading(false);
        return;
      }

      const product = products.find(
        (p) => p.id === (data.productId || productId),
      );
      const movementWithName = {
        ...data,
        productName: product?.name ?? "",
      };

      if (editingId) {
        setMovements((prev) =>
          prev.map((m) => (m.id === editingId ? movementWithName : m)),
        );
      } else {
        setMovements((prev) => [movementWithName, ...prev]);
      }
      setSuccess(t("movement.created"));
      resetForm();
    } catch {
      setError(t("movement.error"));
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (movement: Movement) => {
    const confirmed = window.confirm(
      `${t("common.confirm_delete")} "${movement.document}"?`,
    );
    if (!confirmed) return;

    setDeletingId(movement.id);
    setError("");
    setSuccess("");
    try {
      const res = await fetch(`/api/movements?id=${movement.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setMovements((prev) => prev.filter((m) => m.id !== movement.id));
        if (editingId === movement.id) resetForm();
        setSuccess(t("movement.deleted"));
      } else {
        setError(getMovementError(res.status));
      }
    } catch {
      setError(t("movement.error"));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>
            {editingId ? t("common.edit") : t("movement.title")}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-4">
              <div className="space-y-2">
                <RequiredLabel>{t("movement.product")}</RequiredLabel>
                <Select
                  value={productId}
                  onValueChange={setProductId}
                  disabled={loading || productsLoading || products.length === 0}
                >
                  <SelectTrigger>
                    <SelectValue placeholder={t("movement.select_product")} />
                  </SelectTrigger>
                  <SelectContent>
                    {products.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.code} - {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="mov-document">{t("movement.document")}</Label>
                <Input
                  id="mov-document"
                  value={document}
                  onChange={(e) => setDocument(e.target.value)}
                  placeholder={t("movement.document_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel htmlFor="mov-date">
                  {t("movement.date")}
                </RequiredLabel>
                <Input
                  id="mov-date"
                  type="date"
                  value={movementDate}
                  onChange={(e) => setMovementDate(e.target.value)}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="mov-customer">{t("movement.customer")}</Label>
                <Input
                  id="mov-customer"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder={t("movement.customer_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel htmlFor="mov-quantity">
                  {t("movement.quantity")}
                </RequiredLabel>
                <Input
                  id="mov-quantity"
                  type="number"
                  min="1"
                  value={quantity}
                  onChange={(e) => setQuantity(e.target.value)}
                  placeholder={t("movement.quantity_placeholder")}
                  disabled={loading}
                />
              </div>
              <div className="space-y-2">
                <RequiredLabel>{t("movement.type")}</RequiredLabel>
                <div className="flex gap-2 pt-1">
                  <Button
                    type="button"
                    variant={type === "ENTRADA" ? "default" : "outline"}
                    size="sm"
                    onClick={() => setType("ENTRADA")}
                    className="flex-1"
                    disabled={loading}
                  >
                    {t("movement.entrada")}
                  </Button>
                  <Button
                    type="button"
                    variant={type === "SAIDA" ? "destructive" : "outline"}
                    size="sm"
                    onClick={() => setType("SAIDA")}
                    className="flex-1"
                    disabled={loading}
                  >
                    {t("movement.saida")}
                  </Button>
                </div>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-4">
              <div className="space-y-2">
                <Label htmlFor="mov-notes">{t("movement.notes")}</Label>
                <Input
                  id="mov-notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={t("movement.notes_placeholder")}
                  disabled={loading}
                />
              </div>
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
                    : t("movement.add")}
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
                { width: "10rem" },
                { width: "minmax(10rem, 1fr)" },
                { width: "7rem", badge: true },
                { width: "6rem", className: "font-mono" },
                { width: "9rem", className: "font-mono" },
                { width: "minmax(10rem, 1fr)" },
                { width: "minmax(10rem, 1fr)" },
                { width: "10rem", actions: true },
              ]}
            />
          ) : movements.length === 0 ? (
            <p className="p-6 text-muted-foreground text-sm">
              {t("common.no_data")}
            </p>
          ) : (
            <>
              <div className="grid gap-3 p-3 md:hidden">
                {movements.map((mov) => (
                  <div key={mov.id} className="rounded-md border p-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="break-words font-medium">
                          {mov.productName}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {formatDate(mov.movementDate ?? mov.createdAt)}
                        </p>
                      </div>
                      <Badge
                        variant={
                          mov.type === "ENTRADA" ? "success" : "destructive"
                        }
                      >
                        {mov.type === "ENTRADA"
                          ? t("movement.entrada")
                          : t("movement.saida")}
                      </Badge>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("movement.document")}
                        </dt>
                        <dd className="break-all font-mono text-xs">
                          {mov.document}
                        </dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("movement.customer")}
                        </dt>
                        <dd className="break-words">
                          {mov.customerName || "-"}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("movement.quantity")}
                        </dt>
                        <dd className="font-mono">{mov.quantity}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("movement.notes")}
                        </dt>
                        <dd className="break-words">{mov.notes || "-"}</dd>
                      </div>
                    </dl>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleEdit(mov.id)}
                        disabled={deletingId === mov.id}
                        aria-label={`${t("common.edit")} ${mov.document}`}
                      >
                        <Pencil className="h-4 w-4" />
                        {t("common.edit")}
                      </Button>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1 gap-2"
                        onClick={() => handleDelete(mov)}
                        disabled={deletingId === mov.id}
                        aria-label={`${t("common.delete")} ${mov.document}`}
                      >
                        {deletingId === mov.id ? (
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
                      <TableHead className="w-24">
                        {t("movement.date")}
                      </TableHead>
                      <TableHead>{t("movement.product")}</TableHead>
                      <TableHead className="w-24">
                        {t("movement.type")}
                      </TableHead>
                      <TableHead className="w-20">
                        {t("movement.quantity")}
                      </TableHead>
                      <TableHead>{t("movement.document")}</TableHead>
                      <TableHead>{t("movement.customer")}</TableHead>
                      <TableHead>{t("movement.notes")}</TableHead>
                      <TableHead className="w-40 text-right">
                        {t("movement.actions")}
                      </TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {movements.map((mov) => (
                      <TableRow key={mov.id}>
                        <TableCell className="text-xs text-muted-foreground">
                          {formatDate(mov.movementDate ?? mov.createdAt)}
                        </TableCell>
                        <TableCell className="whitespace-normal break-words">
                          {mov.productName}
                        </TableCell>
                        <TableCell>
                          <Badge
                            variant={
                              mov.type === "ENTRADA" ? "success" : "destructive"
                            }
                          >
                            {mov.type === "ENTRADA"
                              ? t("movement.entrada")
                              : t("movement.saida")}
                          </Badge>
                        </TableCell>
                        <TableCell className="font-mono">
                          {mov.quantity}
                        </TableCell>
                        <TableCell className="whitespace-normal break-all font-mono text-xs">
                          {mov.document}
                        </TableCell>
                        <TableCell className="whitespace-normal break-words">
                          {mov.customerName || "-"}
                        </TableCell>
                        <TableCell className="whitespace-normal break-words text-sm text-muted-foreground">
                          {mov.notes || "-"}
                        </TableCell>
                        <TableCell>
                          <div className="flex justify-end gap-2">
                            <Button
                              variant="outline"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleEdit(mov.id)}
                              disabled={deletingId === mov.id}
                              aria-label={`${t("common.edit")} ${mov.document}`}
                            >
                              <Pencil className="h-4 w-4" />
                              {t("common.edit")}
                            </Button>
                            <Button
                              variant="destructive"
                              size="sm"
                              className="gap-2"
                              onClick={() => handleDelete(mov)}
                              disabled={deletingId === mov.id}
                              aria-label={`${t("common.delete")} ${mov.document}`}
                            >
                              {deletingId === mov.id ? (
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
