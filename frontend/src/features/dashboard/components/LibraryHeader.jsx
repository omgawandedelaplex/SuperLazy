export default function LibraryHeader({
  loading,
  totalItems,
  hasProcessing,
  processingCount,
}) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h2 className="flex items-center gap-2 text-lg font-semibold">
          Your library

          {!loading && (
            <span className="rounded-full bg-stone-200/70 px-2.5 py-0.5 text-xs font-medium text-stone-700">
              {totalItems}
            </span>
          )}
        </h2>

        {hasProcessing && (
          <p
            className="flex items-center gap-2 text-sm text-stone-600"
            role="status"
          >
            <span className="h-2 w-2 animate-pulse rounded-full bg-[#0f6b5e]" />
            Processing {processingCount}{" "}
            {processingCount === 1 ? "item" : "items"}...
          </p>
        )}
      </div>
    </div>
  );
}
