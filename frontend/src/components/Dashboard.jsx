
import { useEffect, useMemo, useRef, useState } from "react";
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

const FILTER_OPTIONS = [
  { label: "All", value: "all" },
  { label: "Videos", value: "youtube" },
  { label: "PDFs", value: "pdf" },
];

const time = (item) => Date.parse(item.created_at) || 0;

const SORTERS = {
  newest: (a, b) => time(b) - time(a),
  oldest: (a, b) => time(a) - time(b),
  title: (a, b) =>
    (a.title || "").localeCompare(b.title || ""),
};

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
  const fileInputRef = useRef(null);

  // Saved items
  const [items, setItems] = useState([]);

  // Workspace
  const [organizations, setOrganizations] = useState([]);
  const [organizationId, setOrganizationId] = useState("");

  // Save form
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [pdfFile, setPdfFile] = useState(null);

  // Library controls
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [activeFilter, setActiveFilter] = useState("all");

  // Loading and errors
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  // Pagination
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  // Fetch available organizations.
  useEffect(() => {
    let active = true;

    async function loadOrganizations() {
      try {
        const response = await api.get("/organizations/");

        if (active) {
          setOrganizations(response.data.organizations || []);
        }
      } catch (requestError) {
        console.error(
          "Could not load organizations:",
          requestError
        );
      }
    }

    loadOrganizations();

    return () => {
      active = false;
    };
  }, []);

  // Fetch items whenever page, filter, or workspace changes.
  useEffect(() => {
    let active = true;

    async function loadItems() {
      setLoading(true);

      try {
        const params = {
          page,
          limit: PAGE_SIZE,
        };

        if (activeFilter !== "all") {
          params.type = activeFilter;
        }

        if (organizationId) {
          params.organization_id = organizationId;
        }

        const response = await api.get("/items", {
          params,
        });

        if (active) {
          setItems(response.data.items || []);
          setTotalPages(response.data.total_pages || 0);
          setTotalItems(response.data.total || 0);
          setError("");
        }
      } catch {
        if (active) {
          setError(
            "Could not load your saved items. Please try again."
          );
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
  }, [page, activeFilter, organizationId]);

  // Check if any item is still processing.
  const processingCount = items.filter(
    (item) => item.status === "processing"
  ).length;

  const hasProcessing = processingCount > 0;

  // Poll items while processing is in progress.
  useEffect(() => {
    if (!hasProcessing) return;

    const timer = setInterval(async () => {
      try {
        const params = {
          page,
          limit: PAGE_SIZE,
        };

        if (activeFilter !== "all") {
          params.type = activeFilter;
        }

        if (organizationId) {
          params.organization_id = organizationId;
        }

        const response = await api.get("/items", {
          params,
        });

        setItems(response.data.items || []);
        setTotalPages(response.data.total_pages || 0);
        setTotalItems(response.data.total || 0);
      } catch {
        // Retry on the next polling interval.
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [hasProcessing, page, activeFilter, organizationId]);

  // Keep pagination valid.
  useEffect(() => {
    if (totalPages === 0 && page !== 1) {
      setPage(1);
    } else if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const showControls = totalItems >= CONTROLS_MIN_ITEMS;

  // Search and sorting on the currently loaded page.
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

  // Open PDF file picker.
  function handleFileSelect(event) {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");

    const isPDF =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");

    if (!isPDF) {
      setError("Please select a valid PDF file.");
      event.target.value = "";
      return;
    }

    setPdfFile(file);
    setUrl("");
  }

  // Remove selected PDF.
  function handleRemoveFile() {
    setPdfFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  // Unified save handler: URL or PDF.
  async function handleSubmit(event) {
    event.preventDefault();

    setError("");

    if (!pdfFile && !url.trim()) {
      setError("Please paste a link or select a PDF.");
      return;
    }

    setSaving(true);

    try {
      let response;

      if (pdfFile) {
        // PDF upload using multipart/form-data.
        const formData = new FormData();

        formData.append("file", pdfFile);

        if (note.trim()) {
          formData.append("note", note.trim());
        }

        if (organizationId) {
          formData.append("organization_id", organizationId);
        }

        response = await api.post(
          "/items/upload",
          formData
        );
      } else {
        // YouTube/article save API.
        response = await api.post("/items", {
          url: url.trim(),
          ...(note.trim()
            ? { note: note.trim() }
            : {}),
          ...(organizationId
            ? { organization_id: organizationId }
            : {}),
        });
      }

      const createdItem = response.data.item || response.data;

      // Update total count.
      const updatedTotal = totalItems + 1;

      setTotalItems(updatedTotal);
      setTotalPages(
        Math.ceil(updatedTotal / PAGE_SIZE)
      );

      // Reset filters to show the newly saved item.
      setActiveFilter("all");
      setQuery("");
      setSort("newest");

      if (page === 1) {
        setItems((currentItems) =>
          [
            createdItem,
            ...currentItems.filter(
              (item) => item.id !== createdItem.id
            ),
          ].slice(0, PAGE_SIZE)
        );
      } else {
        setPage(1);
      }

      // Reset form.
      setUrl("");
      setNote("");
      setNoteOpen(false);
      setPdfFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    } catch (requestError) {
      const detail = requestError.response?.data?.detail;

      setError(
        (typeof detail === "string"
          ? detail
          : detail?.message) ||
          "Could not save your item. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  // Change content filter.
  function handleFilterChange(filter) {
    setActiveFilter(filter);
    setPage(1);
    setQuery("");
  }

  // Change workspace.
  function handleWorkspaceChange(event) {
    setOrganizationId(event.target.value);
    setPage(1);
    setActiveFilter("all");
    setQuery("");
    setSort("newest");
    setError("");
  }

  function handlePreviousPage() {
    setPage((currentPage) =>
      Math.max(1, currentPage - 1)
    );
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

  const selectedOrganization = organizations.find(
    (organization) => organization.id === organizationId
  );

  return (
    <div className="min-h-screen bg-[#f6f5f1] text-stone-900">
      <main className="mx-auto max-w-6xl px-5 pb-10 pt-6">

        {/* Header */}
        <header>
          <h1 className="text-2xl font-bold tracking-tight">
            Save something to remember
          </h1>

          <p className="mt-1 text-sm text-stone-600">
            Paste a link or upload a PDF. It gets
            summarized and tagged for you.
          </p>
        </header>

        {/* Workspace Selector */}
        <div className="mt-5 max-w-sm">
          <label
            htmlFor="workspace"
            className="mb-1.5 block text-sm font-medium text-stone-700"
          >
            Workspace
          </label>

          <select
            id="workspace"
            value={organizationId}
            onChange={handleWorkspaceChange}
            disabled={saving}
            className={`min-h-11 w-full ${FIELD}`}
          >
            <option value="">Personal</option>

            {organizations.map((organization) => (
              <option
                key={organization.id}
                value={organization.id}
              >
                {organization.name} ({organization.role})
              </option>
            ))}
          </select>

          <p className="mt-1.5 text-xs text-stone-500">
            {selectedOrganization
              ? `Saving to ${selectedOrganization.name}`
              : "Saving to your personal workspace"}
          </p>
        </div>

        {/* Unified Save Area */}
        <form
          onSubmit={handleSubmit}
          className="mt-4 rounded-2xl bg-white p-3 ring-1 ring-stone-200/80"
        >
          <div className="flex flex-col gap-3 sm:flex-row">

            {/* URL Input */}
            <div className="relative min-w-0 flex-1">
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
                onChange={(event) => {
                  setUrl(event.target.value);

                  if (event.target.value) {
                    setPdfFile(null);

                    if (fileInputRef.current) {
                      fileInputRef.current.value = "";
                    }
                  }
                }}
                disabled={!!pdfFile || saving}
                className={`min-h-11 w-full pl-11 disabled:bg-stone-100 disabled:text-stone-400 ${FIELD}`}
                placeholder="Paste a YouTube or article link"
                aria-label="YouTube or article link"
              />
            </div>

            {/* Hidden PDF Input */}
            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,application/pdf"
              onChange={handleFileSelect}
              className="hidden"
              aria-label="Select PDF file"
            />

            {/* Upload PDF Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={saving || !!url.trim()}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`}
            >
              <svg
                viewBox="0 0 20 20"
                className="h-4 w-4"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                aria-hidden="true"
              >
                <path
                  d="M10 13V3m0 0L6.5 6.5M10 3l3.5 3.5M3.5 12v3.5a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1V12"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>

              Upload PDF
            </button>

            {/* Add Note */}
            <button
              type="button"
              onClick={() => setNoteOpen((open) => !open)}
              aria-expanded={noteOpen}
              aria-controls="note-field"
              disabled={saving}
              className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-stone-300 px-4 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50 ${FOCUS_RING}`}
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

            {/* Save */}
            <button
              type="submit"
              disabled={
                saving || (!url.trim() && !pdfFile)
              }
              className={`min-h-11 rounded-xl bg-[#0f6b5e] px-7 font-semibold text-white transition-colors hover:bg-[#0c574c] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
            >
              {saving
                ? pdfFile
                  ? "Uploading..."
                  : "Saving..."
                : "Save"}
            </button>
          </div>

          {/* Selected PDF Preview */}
          {pdfFile && (
            <div className="mt-3 flex items-center justify-between rounded-xl border border-stone-200 bg-stone-50 px-3 py-2">
              <div className="flex min-w-0 items-center gap-3">
                <svg
                  viewBox="0 0 24 24"
                  className="h-7 w-7 shrink-0 text-red-600"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                >
                  <path
                    d="M6 2.75h8l5 5V21a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V4.75a2 2 0 0 1 2-2Z"
                  />
                  <path d="M14 2.75v5h5" />
                  <path d="M7 15h10M7 18h7" />
                </svg>

                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">
                    {pdfFile.name}
                  </p>
                  <p className="text-xs text-stone-500">
                    {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleRemoveFile}
                disabled={saving}
                className="ml-3 rounded-lg p-2 text-stone-500 hover:bg-stone-200 hover:text-red-600"
                aria-label="Remove selected PDF"
              >
                ✕
              </button>
            </div>
          )}

          {/* Optional Note */}
          {noteOpen && (
            <textarea
              id="note-field"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={saving}
              className={`mt-3 min-h-20 w-full resize-y py-2 ${FIELD}`}
              placeholder="Optional note"
              aria-label="Optional note"
              maxLength={20000}
            />
          )}
        </form>

        {/* Error Message */}
        {error && (
          <p
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        {/* Library Heading */}
        <div className="mt-6 flex flex-col gap-3">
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

          {/* Content Type Tabs */}
          <div className="flex items-center gap-2 border-b border-stone-200">
            {FILTER_OPTIONS.map((filter) => {
              const isActive =
                activeFilter === filter.value;

              return (
                <button
                  key={filter.value}
                  type="button"
                  onClick={() =>
                    handleFilterChange(filter.value)
                  }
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

          {/* Search and Sorting */}
          {showControls && (
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <input
                type="search"
                value={query}
                onChange={(event) =>
                  setQuery(event.target.value)
                }
                className={`min-h-10 text-sm sm:w-56 ${FIELD}`}
                placeholder="Search title or tag"
                aria-label="Search your library"
              />

              <select
                value={sort}
                onChange={(event) =>
                  setSort(event.target.value)
                }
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

        {/* Library Items */}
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
                {activeFilter === "pdf"
                  ? "No PDFs saved yet"
                  : activeFilter === "youtube"
                    ? "No videos saved yet"
                    : "Your library is empty"}
              </p>

              <p className="mt-1 text-sm text-stone-600">
                {activeFilter === "pdf"
                  ? "Upload your first PDF above."
                  : activeFilter === "youtube"
                    ? "Paste a video link above to get started."
                    : "Paste a link or upload a PDF above to get started."}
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

        {/* Pagination */}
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
