import { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Package,
  PackageCheck,
  PackageMinus,
  ShoppingCart,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "./ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "./ui/table";
import { TableSkeleton } from "./ui/table-skeleton";

interface Product {
  id: string;
  code: string;
  name: string;
  unit: string | null;
  minimumStock: number;
  location: string | null;
}

interface Movement {
  productId: string;
  quantity: number;
  type: "ENTRADA" | "SAIDA";
}

interface RestockProduct extends Product {
  currentStock: number;
  missingQuantity: number;
}

interface InventoryProduct extends RestockProduct {
  needsRestock: boolean;
}

export function RestockDashboard({
  messages,
}: {
  messages: Record<string, string>;
}) {
  const t = (key: string) => messages[key] || key;
  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<Movement[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let isCurrent = true;

    const loadDashboard = async () => {
      setLoading(true);
      setError("");
      try {
        const [productsRes, movementsRes] = await Promise.all([
          fetch("/api/products"),
          fetch("/api/movements"),
        ]);
        if (!productsRes.ok || !movementsRes.ok) {
          throw new Error("Failed to fetch restock data");
        }

        const [productsData, movementsData] = (await Promise.all([
          productsRes.json(),
          movementsRes.json(),
        ])) as [Product[], Movement[]];
        if (!isCurrent) return;

        setProducts(productsData);
        setMovements(movementsData);
      } catch {
        if (isCurrent) setError(t("restock.error"));
      } finally {
        if (isCurrent) setLoading(false);
      }
    };

    loadDashboard();

    return () => {
      isCurrent = false;
    };
  }, []);

  const stockByProduct = useMemo(
    () =>
      movements.reduce<Record<string, number>>((acc, movement) => {
        const sign = movement.type === "ENTRADA" ? 1 : -1;
        acc[movement.productId] =
          (acc[movement.productId] ?? 0) + sign * movement.quantity;
        return acc;
      }, {}),
    [movements],
  );

  const inventoryProducts = useMemo<InventoryProduct[]>(
    () =>
      products
        .map((product) => {
          const currentStock = stockByProduct[product.id] ?? 0;
          const missingQuantity = Math.max(product.minimumStock - currentStock, 0);
          return {
            ...product,
            currentStock,
            missingQuantity,
            needsRestock:
              product.minimumStock > 0 && currentStock <= product.minimumStock,
          };
        }),
    [products, stockByProduct],
  );

  const restockProducts = useMemo<RestockProduct[]>(
    () =>
      inventoryProducts
        .filter((product) => product.needsRestock)
        .sort((a, b) => b.missingQuantity - a.missingQuantity),
    [inventoryProducts],
  );

  const totalStock = inventoryProducts.reduce(
    (sum, product) => sum + product.currentStock,
    0,
  );
  const zeroStockCount = restockProducts.filter(
    (product) => product.currentStock <= 0,
  ).length;
  const totalMissing = restockProducts.reduce(
    (sum, product) => sum + product.missingQuantity,
    0,
  );
  const maxMissing = Math.max(
    1,
    ...restockProducts.map((product) => product.missingQuantity),
  );

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">
          {t("restock.title")}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {t("restock.subtitle")}
        </p>
      </div>

      {error && <p className="text-sm text-destructive">{error}</p>}

      <div className="grid gap-4 md:grid-cols-4">
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <Package className="h-9 w-9 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">
                {t("restock.total_products")}
              </p>
              <p className="text-2xl font-semibold">{products.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <PackageCheck className="h-9 w-9 text-green-700" />
            <div>
              <p className="text-sm text-muted-foreground">
                {t("restock.total_stock")}
              </p>
              <p className="text-2xl font-semibold">{totalStock}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <AlertTriangle className="h-9 w-9 text-destructive" />
            <div>
              <p className="text-sm text-muted-foreground">
                {t("restock.critical_products")}
              </p>
              <p className="text-2xl font-semibold">{restockProducts.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <PackageMinus className="h-9 w-9 text-destructive" />
            <div>
              <p className="text-sm text-muted-foreground">
                {t("restock.zero_stock")}
              </p>
              <p className="text-2xl font-semibold">{zeroStockCount}</p>
            </div>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex items-center gap-4 p-6">
            <ShoppingCart className="h-9 w-9 text-primary" />
            <div>
              <p className="text-sm text-muted-foreground">
                {t("restock.total_to_restock")}
              </p>
              <p className="text-2xl font-semibold">{totalMissing}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{t("restock.chart_title")}</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-3">
              {Array.from({ length: 8 }).map((_, index) => (
                <div key={index} className="h-8 rounded-md bg-muted animate-pulse" />
              ))}
            </div>
          ) : restockProducts.length === 0 ? (
            <div className="flex items-center gap-3 rounded-lg border bg-secondary p-4">
              <PackageCheck className="h-5 w-5 text-green-700" />
              <p className="text-sm">{t("restock.no_items")}</p>
            </div>
          ) : (
            <div className="space-y-4">
              {restockProducts.slice(0, 10).map((product) => (
                <div key={product.id} className="grid gap-2 md:grid-cols-[12rem_1fr_5rem] md:items-center">
                  <div className="min-w-0">
                    <p className="break-words text-sm font-medium">{product.name}</p>
                  </div>
                  <div className="h-4 overflow-hidden rounded-full bg-muted">
                    <div
                      className="h-full rounded-full bg-destructive"
                      style={{
                        width: `${Math.max(
                          6,
                          (product.missingQuantity / maxMissing) * 100,
                        )}%`,
                      }}
                    />
                  </div>
                  <p className="text-right text-sm font-mono text-destructive">
                    {product.missingQuantity}
                  </p>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("restock.inventory_title")}</CardTitle>
        </CardHeader>
        <CardContent className="p-0 overflow-x-auto">
          {loading ? (
            <TableSkeleton
              columns={[
                { width: "8rem", className: "font-mono" },
                { width: "minmax(12rem, 1.4fr)" },
                { width: "7rem", className: "font-mono" },
                { width: "7rem", className: "font-mono" },
                { width: "7rem", className: "font-mono" },
                { width: "8rem", badge: true },
                { width: "minmax(10rem, 1fr)" },
              ]}
            />
          ) : inventoryProducts.length === 0 ? (
            <p className="p-6 text-sm text-muted-foreground">
              {t("common.no_data")}
            </p>
          ) : (
            <>
              <div className="grid gap-3 p-3 md:hidden">
                {inventoryProducts.map((product) => (
                  <div key={product.id} className="rounded-md border p-3">
                    <div className="min-w-0">
                      <p className="break-words font-medium">{product.name}</p>
                      <p className="mt-1 font-mono text-xs text-muted-foreground">
                        {product.code}
                      </p>
                    </div>
                    <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("product.current_stock")}
                        </dt>
                        <dd
                          className={
                            product.needsRestock
                              ? "font-mono font-semibold text-destructive"
                              : "font-mono font-semibold"
                          }
                        >
                          {product.currentStock}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("restock.status")}
                        </dt>
                        <dd
                          className={
                            product.needsRestock
                              ? "font-medium text-destructive"
                              : "font-medium text-green-700"
                          }
                        >
                          {product.needsRestock
                            ? t("restock.low_stock")
                            : t("restock.ok")}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-xs text-muted-foreground">
                          {t("product.minimum_stock")}
                        </dt>
                        <dd className="font-mono">{product.minimumStock}</dd>
                      </div>
                      <div className="min-w-0">
                        <dt className="text-xs text-muted-foreground">
                          {t("product.location")}
                        </dt>
                        <dd className="break-words">{product.location || "-"}</dd>
                      </div>
                    </dl>
                  </div>
                ))}
              </div>
              <div className="hidden md:block">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t("product.code")}</TableHead>
                      <TableHead>{t("product.name")}</TableHead>
                      <TableHead>{t("product.current_stock")}</TableHead>
                      <TableHead>{t("product.minimum_stock")}</TableHead>
                      <TableHead>{t("restock.missing")}</TableHead>
                      <TableHead>{t("restock.status")}</TableHead>
                      <TableHead>{t("product.location")}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {inventoryProducts.map((product) => (
                      <TableRow key={product.id}>
                        <TableCell className="font-mono">{product.code}</TableCell>
                        <TableCell className="font-medium">{product.name}</TableCell>
                        <TableCell
                          className={
                            product.needsRestock
                              ? "font-mono font-semibold text-destructive"
                              : "font-mono"
                          }
                        >
                          {product.currentStock}
                        </TableCell>
                        <TableCell className="font-mono">{product.minimumStock}</TableCell>
                        <TableCell className="font-mono font-semibold">
                          {product.missingQuantity}
                        </TableCell>
                        <TableCell
                          className={
                            product.needsRestock
                              ? "font-medium text-destructive"
                              : "font-medium text-green-700"
                          }
                        >
                          {product.needsRestock
                            ? t("restock.low_stock")
                            : t("restock.ok")}
                        </TableCell>
                        <TableCell>{product.location || "-"}</TableCell>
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
