
import { useEffect, useMemo, useState } from "react";
import api from "../api/api";
import Notecard from "./Notecard";

const PAGE_SIZE = 10;

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b5e]";

const FIELD =
  "rounded-xl border border-stone-300 bg-white px-4 text-stone-900 placeholder:text-stone-500 focus:border-[#0f6b5e] focus:outline-none focus:ring-2 focus:ring-[#0f6b5e]/20";

const SORT_OPTIONS = [
  ["newest", "Newest"],
  ["oldest", "Oldest"],
  ["title", "A to Z"],
];

const time = (item) => Date.parse(item.created_at) || 0;

const SORTERS = {
  newest: (a, b) => time(b) - time(a),
  oldest: (a, b) => time(a) - time(b),
  title: (a, b) => (a.title || "").localeCompare(b.title || ""),
};

// Search and sort only appear once the library is big enough to need them.
const CONTROLS_MIN_ITEMS = 4;

function SkeletonCard() {
  return (
    <div
      className="h-80 animate-pulse rounded-2xl bg-stone-200/70"
      aria-hidden="true"
    />
  );
}

function Dashboard() {
  const [items, setItems] = useState([]);

  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);

  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Pagination state
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  // Fetch items whenever the current page changes.
  useEffect(() => {
    let active = true;

    async function loadItems() {
      setLoading(true);

      try {
        const response = await api.get("/items", {
          params: {
            page,
            limit: PAGE_SIZE,
          },
        });

        if (active) {
          setItems(response.data.items);
          setTotalPages(response.data.total_pages);
          setTotalItems(response.data.total);
          setError("");
        }
      } catch {
        if (active) {
          setError("Could not load your saved items. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadItems();

    return () => {
      active = false;
    };
  }, [page]);

  // While anything is still processing, check again every 4 seconds.
  const processingCount = items.filter(
    (item) => item.status === "processing"
  ).length;

  const hasProcessing = processingCount > 0;

  useEffect(() => {
    if (!hasProcessing) return;

    const timer = setInterval(async () => {
      try {
        const response = await api.get("/items", {
          params: {
            page,
            limit: PAGE_SIZE,
          },
        });

        setItems(response.data.items);
        setTotalPages(response.data.total_pages);
        setTotalItems(response.data.total);
      } catch {
        // Ignore one failed check. The next interval will try again.
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [hasProcessing, page]);

  // Keep the current page valid if the total number of items changes.
  useEffect(() => {
    if (totalPages === 0 && page !== 1) {
      setPage(1);
    } else if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const showControls = totalItems >= CONTROLS_MIN_ITEMS;

  // Search and sorting are currently applied to the loaded page.
  const visibleItems = useMemo(() => {
    if (!showControls) return items;

    const needle = query.trim().toLowerCase();

    const matches = needle
      ? items.filter(
          (item) =>
            item.title?.toLowerCase().includes(needle) ||
            item.tags?.some((tag) =>
              tag.toLowerCase().includes(needle)
            )
        )
      : items;

    return [...matches].sort(SORTERS[sort]);
  }, [items, showControls, query, sort]);

  // Save a new item.
  async function handleSubmit(event) {
    event.preventDefault();

    setError("");
    setSaving(true);

    try {
      const response = await api.post("/items", {
        url,
        ...(note.trim() ? { note: note.trim() } : {}),
      });

      // Update the total item count.
      const updatedTotal = totalItems + 1;

      setTotalItems(updatedTotal);
      setTotalPages(Math.ceil(updatedTotal / PAGE_SIZE));

      if (page === 1) {
        // Add the new item at the beginning of the first page.
        setItems((currentItems) =>
          [
            response.data,
            ...currentItems.filter(
              (item) => item.id !== response.data.id
            ),
          ].slice(0, PAGE_SIZE)
        );
      } else {
        // Go back to page 1 so the newly saved item is visible.
        setPage(1);
      }

      setUrl("");
      setNote("");
      setNoteOpen(false);
    } catch (requestError) {
      const detail = requestError.response?.data?.detail;

      setError(
        (typeof detail === "string" ? detail : detail?.message) ||
          "Could not save this item. Please check the URL and try again."
      );
    } finally {
      setSaving(false);
    }
  }

  function handlePreviousPage() {
    setPage((currentPage) => Math.max(1, currentPage - 1));
  }

  function handleNextPage() {
    setPage((currentPage) =>
      Math.min(totalPages, currentPage + 1)
    );
  }

  const noteLabel = noteOpen
    ? "Hide note"
    : note.trim()
      ? "Edit note"
      : "Add note";

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-stone-900">
      <main className="mx-auto max-w-6xl px-5 pb-10 pt-6">

        {/* Header */}
        <header>
          <h1 className="text-2xl font-bold tracking-tight">
            Save something to remember
          </h1>

          <p className="mt-1 text-sm text-stone-600">
            Paste a link. It gets summarized and tagged for you.
          </p>
        </header>

        {/* Save item form */}
        <form
          onSubmit={handleSubmit}
          className="mt-4 rounded-2xl bg-white p-3 ring-1 ring-stone-200/80"
        >
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <svg
                viewBox="0 0 20 20"
                className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-500"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                aria-hidden="true"
              >
                <path
                  d="M8 12a4 4 0 0 0 5.66 0l2.5-2.5a4 4 0 0 0-5.66-5.66L9.5 5M12 8a4 4 0 0 0-5.66 0l-2.5 2.5a4 4 0 0 0 5.66 5.66L10.5 15"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              <input
                type="url"
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                className={`min-h-11 w-full pl-11 ${FIELD}`}
                placeholder="Paste a YouTube or article link"
                aria-label="YouTube or article link"
                required
              />
            </div>

            <button
              type="button"
              onClick={() => setNoteOpen((open) => !open)}
              aria-expanded={noteOpen}
              aria-controls="note-field"
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 ${FOCUS_RING}`}
            >
              <svg
                viewBox="0 0 20 20"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                aria-hidden="true"
              >
                <path
                  d="M4 16l1-4 8.5-8.5a1.4 1.4 0 0 1 2 2L7 14l-3 2z"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              {noteLabel}
            </button>

            <button
              type="submit"
              disabled={saving}
              className={`min-h-11 rounded-xl bg-[#0f6b5e] px-7 font-semibold text-white transition-colors hover:bg-[#0c574c] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>

          {noteOpen && (
            <textarea
              id="note-field"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className={`mt-3 min-h-20 w-full resize-y py-2 ${FIELD}`}
              placeholder="Optional note"
              aria-label="Optional note"
              maxLength={20000}
            />
          )}
        </form>

        {/* Error message */}
        {error && (
          <p
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* Library heading and controls */}
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <h2 className="flex items-center gap-2 text-lg font-semibold">
              Your library

              {!loading && totalItems > 0 && (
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
                <span
                  className="h-2 w-2 animate-pulse rounded-full bg-[#0f6b5e]"
                  aria-hidden="true"
                />

                Processing {processingCount}{" "}
                {processingCount === 1 ? "item" : "items"}...
              </p>
            )}
          </div>

          {showControls && (
            <div className="flex gap-2">
              <input
                type="search"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                className={`min-h-10 w-full text-sm sm:w-56 ${FIELD}`}
                placeholder="Search title or tag"
                aria-label="Search your library"
              />

              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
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
        </div>

        {/* Items */}
        {loading ? (
          <div
            className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3"
            role="status"
            aria-label="Loading your saved items"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <SkeletonCard key={index} />
            ))}
          </div>
        ) : items.length === 0 ? (
          !error && (
            <div className="mt-4 rounded-2xl border border-dashed border-stone-300 px-6 py-12 text-center">
              <p className="font-semibold">
                Your library is empty
              </p>

              <p className="mt-1 text-sm text-stone-600">
                Paste a link above to save your first item.
              </p>
            </div>
          )
        ) : visibleItems.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-stone-300 px-6 py-12 text-center">
            <p className="font-semibold">
              No items match your search
            </p>

            <p className="mt-1 text-sm text-stone-600">
              Try a different word or clear the search.
            </p>
          </div>
        ) : (
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Notecard items={visibleItems} />
          </div>
        )}

        {/* Pagination controls */}
        {!loading && totalPages > 1 && (
          <div className="mt-8 flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={handlePreviousPage}
              disabled={page === 1}
              className={`rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
            >
              Previous
            </button>

            <span className="text-sm font-medium text-stone-600">
              Page {page} of {totalPages}
            </span>

            <button
              type="button"
              onClick={handleNextPage}
              disabled={page === totalPages}
              className={`rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-40 ${FOCUS_RING}`}
            >
              Next
            </button>
          </div>
        )}

      </main>
    </div>
  );
}

export default Dashboard;
