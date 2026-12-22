
import { useEffect, useMemo, useRef, useState } from "react";
import { useWorkspace } from "../../../context/useWorkspace";

import {
  fetchDashboardItems,
  saveUrlContent,
  uploadPdfContent,
} from "../services/dashboardService";

const PAGE_SIZE = 10;
const CONTROLS_MIN_ITEMS = 4;

const time = (item) => Date.parse(item.created_at) || 0;

const SORTERS = {
  newest: (a, b) => time(b) - time(a),
  oldest: (a, b) => time(a) - time(b),
  title: (a, b) => (a.title || "").localeCompare(b.title || ""),
};

export default function useDashboardItems() {
  const fileInputRef = useRef(null);

  // Shared workspace state
  const {
    activeWorkspaceId,
    loading: workspaceLoading,
  } = useWorkspace();

  const [items, setItems] = useState([]);
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [noteOpen, setNoteOpen] = useState(false);
  const [pdfFile, setPdfFile] = useState(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("newest");
  const [activeFilter, setActiveFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(0);
  const [totalItems, setTotalItems] = useState(0);

  // Load items whenever the active workspace or filters change
  useEffect(() => {
    if (workspaceLoading) return;

    let active = true;

    async function loadItems() {
      setLoading(true);

      try {
        const params = { page, limit: PAGE_SIZE };

        if (activeFilter !== "all") {
          params.type = activeFilter;
        }

        if (activeWorkspaceId) {
          params.organization_id = activeWorkspaceId;
        }

        const response = await fetchDashboardItems(params);

        if (active) {
          setItems(response.data.items || []);
          setTotalPages(response.data.total_pages || 0);
          setTotalItems(response.data.total || 0);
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
  }, [page, activeFilter, activeWorkspaceId, workspaceLoading]);

  const processingCount = items.filter(
    (item) => item.status === "processing"
  ).length;

  const hasProcessing = processingCount > 0;

  // Poll items while background processing is active
  useEffect(() => {
    if (workspaceLoading || !hasProcessing) return;

    let active = true;

    const timer = setInterval(async () => {
      try {
        const params = { page, limit: PAGE_SIZE };

        if (activeFilter !== "all") {
          params.type = activeFilter;
        }

        if (activeWorkspaceId) {
          params.organization_id = activeWorkspaceId;
        }

        const response = await fetchDashboardItems(params);

        if (active) {
          setItems(response.data.items || []);
          setTotalPages(response.data.total_pages || 0);
          setTotalItems(response.data.total || 0);
        }
      } catch {
        // Retry on the next polling interval.
      }
    }, 4000);

    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [
    hasProcessing,
    page,
    activeFilter,
    activeWorkspaceId,
    workspaceLoading,
  ]);

  // Keep pagination within valid bounds
  useEffect(() => {
    if (totalPages === 0 && page !== 1) {
      setPage(1);
    } else if (totalPages > 0 && page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const showControls = totalItems >= CONTROLS_MIN_ITEMS;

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

  function handleUrlChange(event) {
    setUrl(event.target.value);

    if (event.target.value) {
      setPdfFile(null);

      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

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

  function handleRemoveFile() {
    setPdfFile(null);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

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
        const formData = new FormData();

        formData.append("file", pdfFile);

        if (note.trim()) {
          formData.append("note", note.trim());
        }

        if (activeWorkspaceId) {
          formData.append("organization_id", activeWorkspaceId);
        }

        response = await uploadPdfContent(formData);
      } else {
        response = await saveUrlContent({
          url: url.trim(),
          ...(note.trim() ? { note: note.trim() } : {}),
          ...(activeWorkspaceId
            ? { organization_id: activeWorkspaceId }
            : {}),
        });
      }

      const createdItem = response.data.item || response.data;
      const updatedTotal = totalItems + 1;

      setTotalItems(updatedTotal);
      setTotalPages(Math.ceil(updatedTotal / PAGE_SIZE));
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
        (typeof detail === "string" ? detail : detail?.message) ||
          "Could not save your item. Please try again."
      );
    } finally {
      setSaving(false);
    }
  }

  function handleFilterChange(filter) {
    setActiveFilter(filter);
    setPage(1);
    setQuery("");
  }

  function handlePreviousPage() {
    setPage((currentPage) => Math.max(1, currentPage - 1));
  }

  function handleNextPage() {
    setPage((currentPage) =>
      Math.min(totalPages, currentPage + 1)
    );
  }

  return {
    fileInputRef,
    items,
    activeWorkspaceId,
    url,
    setUrl,
    note,
    setNote,
    noteOpen,
    setNoteOpen,
    pdfFile,
    setPdfFile,
    query,
    setQuery,
    sort,
    setSort,
    activeFilter,
    loading: loading || workspaceLoading,
    saving,
    error,
    page,
    totalPages,
    totalItems,
    processingCount,
    hasProcessing,
    showControls,
    visibleItems,
    handleFileSelect,
    handleRemoveFile,
    handleUrlChange,
    handleSubmit,
    handleFilterChange,
    handlePreviousPage,
    handleNextPage,
  };
}
