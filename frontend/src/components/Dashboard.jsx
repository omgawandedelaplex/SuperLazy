import { useEffect, useState } from "react";
import api from "../api/api";
import Notecard from "./Notecard";

function Dashboard() {
  const [items, setItems] = useState([]);
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    async function loadItems() {
      try {
        const response = await api.get("/items");
        if (active) setItems(response.data);
      } catch {
        if (active) setError("Could not load your saved items. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadItems();
    return () => {
      active = false;
    };
  }, []);

  // While anything is still processing, check again every 4 seconds.
  const hasProcessing = items.some((item) => item.status === "processing");

  useEffect(() => {
    if (!hasProcessing) return;

    const timer = setInterval(async () => {
      try {
        const response = await api.get("/items");
        setItems(response.data);
      } catch {
        // ignore one failed check, the next one will try again
      }
    }, 4000);

    return () => clearInterval(timer);
  }, [hasProcessing]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);

    try {
      const response = await api.post("/items", {
        url,
        ...(note.trim() ? { note: note.trim() } : {}),
      });
      setItems((currentItems) => [
        response.data,
        ...currentItems.filter((item) => item.id !== response.data.id),
      ]);
      setUrl("");
      setNote("");
    } catch (requestError) {
      const detail = requestError.response?.data?.detail;
      setError(
        (typeof detail === "string" ? detail : detail?.message) ||
          "Could not save this item. Please check the URL and try again.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <main className="mx-auto max-w-5xl px-6 py-10">
        <h1 className="text-2xl font-semibold">Save something to remember</h1>
        <p className="mt-1 text-sm text-stone-500">
          Paste a link. It gets summarized and tagged for you.
        </p>

        <form onSubmit={handleSubmit} className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row">
            <input
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="min-h-11 flex-1 rounded-lg border border-stone-300 bg-white px-4 focus:border-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="Paste a YouTube link"
              aria-label="YouTube link"
              required
            />
            <button
              type="submit"
              disabled={saving}
              className="min-h-11 rounded-lg bg-stone-900 px-6 text-white transition hover:bg-stone-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Saving..." : "Save"}
            </button>
          </div>

          <details className="mt-3 text-sm">
            <summary className="cursor-pointer text-stone-500 hover:text-stone-900">
              Add a note
            </summary>
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="mt-2 min-h-20 w-full resize-y rounded-lg border border-stone-300 bg-white px-4 py-2 focus:border-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
              placeholder="Optional note"
              aria-label="Optional note"
              maxLength={20000}
            />
          </details>
        </form>

        {error && (
          <p
            className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
            role="alert"
          >
            {error}
          </p>
        )}

        <h2 className="mt-10 text-sm font-semibold uppercase tracking-wide text-stone-500">
          Your library
        </h2>

        {loading ? (
          <p className="mt-4 text-stone-500" role="status">
            Loading your saved items...
          </p>
        ) : items.length ? (
          <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            <Notecard items={items} />
          </div>
        ) : !error ? (
          <p className="mt-4 text-stone-500">No saved items yet. Add a link above to get started.</p>
        ) : null}
      </main>
    </div>
  );
}

export default Dashboard;