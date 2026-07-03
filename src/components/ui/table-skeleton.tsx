export function TableSkeleton({
  columns,
  rows = 10,
}: {
  columns: Array<{
    className?: string;
    width?: string;
    actions?: boolean;
    badge?: boolean;
  }>;
  rows?: number;
}) {
  return (
    <div className="min-w-full" aria-hidden="true">
      <div className="divide-y">
        {Array.from({ length: rows }).map((_, rowIndex) => (
          <div
            key={rowIndex}
            className="grid min-h-14 items-center gap-4 px-4 py-3"
            style={{
              gridTemplateColumns: columns
                .map((column) => column.width ?? "minmax(0, 1fr)")
                .join(" "),
            }}
          >
            {columns.map((column, columnIndex) => (
              <div
                key={columnIndex}
                className={column.className}
              >
                {column.actions ? (
                  <div className="flex justify-end gap-2">
                    <span className="h-8 w-20 rounded-md bg-muted animate-pulse" />
                    <span className="h-8 w-20 rounded-md bg-muted animate-pulse" />
                  </div>
                ) : column.badge ? (
                  <span className="block h-6 w-20 rounded-full bg-muted animate-pulse" />
                ) : (
                  <span
                    className="block h-5 rounded-md bg-muted animate-pulse"
                    style={{
                      width:
                        rowIndex % 3 === 0
                          ? "88%"
                          : rowIndex % 3 === 1
                            ? "72%"
                            : "56%",
                    }}
                  />
                )}
              </div>
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}
