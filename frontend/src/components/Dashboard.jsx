import { useEffect, useState } from "react";
import api from "../api/api";
import Button from "./Button";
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
    <main className="mx-auto max-w-7xl p-6">
      <section>
        <h1 className="mb-4 text-2xl font-bold">What do you want to remember?</h1>
        <form onSubmit={handleSubmit} className="mb-6 flex flex-col gap-3 sm:flex-row">
          <div className="flex flex-1 flex-col gap-3">
            <input
              type="url"
              value={url}
              onChange={(event) => setUrl(event.target.value)}
              className="min-h-10 w-full rounded-md border-2 border-blue-500 px-4"
              placeholder="Paste a YouTube link or article URL"
              aria-label="YouTube or article URL"
              required
            />
            <textarea
              value={note}
              onChange={(event) => setNote(event.target.value)}
              className="min-h-20 w-full resize-y rounded-md border border-gray-300 px-4 py-2"
              placeholder="Add an optional note"
              aria-label="Optional note"
              maxLength={20000}
            />
          </div>
          <Button
            title={saving ? "Saving..." : "Save"}
            type="submit"
            disabled={saving}
            className="self-start"
          />
        </form>

        {error && (
          <p className="mb-4 text-sm text-red-600" role="alert">
            {error}
          </p>
        )}

        <h2 className="mb-2 text-lg font-semibold">Your library</h2>
        {loading ? (
          <p role="status">Loading your saved items...</p>
        ) : items.length ? (
          <div className="flex flex-wrap gap-3">
            <Notecard items={items} />
          </div>
        ) : !error ? (
          <p className="text-gray-600">No saved items yet. Add a link above to get started.</p>
        ) : null}
      </section>
    </main>
  );
}

export default Dashboard;
