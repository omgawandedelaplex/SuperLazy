const FIELD =
  "rounded-xl border border-stone-300 bg-white px-4 text-stone-900 placeholder:text-stone-500 focus:border-[#0f6b5e] focus:outline-none focus:ring-2 focus:ring-[#0f6b5e]/20";

const SORT_OPTIONS = [
  ["newest", "Newest"],
  ["oldest", "Oldest"],
  ["title", "A to Z"],
];

const FILTER_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Videos", value: "youtube" },
  { label: "PDFs", value: "pdf" },
];

export default function LibraryFilters({
  activeFilter,
  showControls,
  query,
  sort,
  onFilterChange,
  onQueryChange,
  onSortChange,
}) {
  return (
    <>
      <div className="flex items-center gap-2 border-b border-stone-200">
        {FILTER_OPTIONS.map((filter) => {
          const isActive = activeFilter === filter.value;

          return (
            <button
              key={filter.value}
              type="button"
              onClick={() => onFilterChange(filter.value)}
              className={`relative px-4 py-2.5 text-sm font-medium transition-colors ${
                isActive
                  ? "text-[#0f6b5e]"
                  : "text-stone-500 hover:text-stone-900"
              }`}
            >
              {filter.label}
              {isActive && (
                <span className="absolute inset-x-0 bottom-0 h-0.5 rounded-full bg-[#0f6b5e]" />
              )}
            </button>
          );
        })}
      </div>

      {showControls && (
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
          <input
            type="search"
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            className={`min-h-10 text-sm sm:w-56 ${FIELD}`}
            placeholder="Search title or tag"
            aria-label="Search your library"
          />
          <select
            value={sort}
            onChange={(event) => onSortChange(event.target.value)}
            className={`min-h-10 text-sm ${FIELD}`}
            aria-label="Sort your library"
          >
            {SORT_OPTIONS.map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>
      )}
    </>
  );
}
