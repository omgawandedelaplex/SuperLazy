import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../api/api";
import StatusLabel from "../components/StatusLabel";

const TYPE_LABELS = { youtube: "Video", article: "Article", note: "Note" };

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function Section({ title, children }) {
  return (
    <section className="border-t border-stone-200 pt-6">
      <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Page({ children }) {
  return (
    <div className="min-h-screen bg-stone-50 text-stone-900">
      <main className="mx-auto max-w-3xl px-6 py-10">
        <Link to="/dashboard" className="text-sm text-stone-500 hover:text-stone-900">
          ← Back to library
        </Link>
        {children}
      </main>
    </div>
  );
}

function ItemDetail() {
  const { itemId } = useParams();
  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    let timer;

    async function loadItem() {
      try {
        const response = await api.get(`/items/${itemId}`);
        if (!active) return;
        setItem(response.data);
        setError("");
        // Still being processed: look again in 3 seconds.
        if (response.data.status === "processing") {
          timer = setTimeout(loadItem, 3000);
        }
      } catch {
        if (active) setError("Could not load this item. Please try again.");
      } finally {
        if (active) setLoading(false);
      }
    }

    loadItem();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [itemId]);

  if (loading) {
    return (
      <Page>
        <p className="mt-6 text-stone-500" role="status">
          Loading item details...
        </p>
      </Page>
    );
  }

  if (error || !item) {
    return (
      <Page>
        <p
          className="mt-6 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
          role="alert"
        >
          {error || "Item not found."}
        </p>
      </Page>
    );
  }

  const meta = [
    TYPE_LABELS[item.type] || item.type,
    item.author,
    item.duration_seconds != null && `${Math.floor(item.duration_seconds / 60)} min`,
  ].filter(Boolean);

  return (
    <Page>
      <article className="mt-6 space-y-6">
        <header>
          <div className="flex flex-wrap items-center gap-3 text-sm text-stone-500">
            <StatusLabel status={item.status} />
            <span>{meta.join(" · ")}</span>
          </div>
          <h1 className="mt-2 text-3xl font-semibold leading-tight">{item.title}</h1>
          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-block text-sm text-stone-600 underline hover:text-stone-900"
            >
              Open source
            </a>
          )}
        </header>

        {item.thumbnail && (
          <img src={item.thumbnail} alt="" className="w-full rounded-xl border border-stone-200" />
        )}

        {item.error && (
          <p
            className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
            role="alert"
          >
            {item.error}
          </p>
        )}

        {item.note && (
          <Section title="Your note">
            <p className="whitespace-pre-wrap text-stone-700">{item.note}</p>
          </Section>
        )}

        <Section title="Summary">
          <p className="whitespace-pre-wrap text-stone-700">
            {item.summary ||
              (item.status === "processing"
                ? "Still processing. This page updates by itself."
                : "No summary available.")}
          </p>
        </Section>

        {item.key_points?.length > 0 && (
          <Section title="Key points">
            <ul className="list-disc space-y-2 pl-5 text-stone-700">
              {item.key_points.map((point, index) => (
                <li key={`${index}-${point}`}>{point}</li>
              ))}
            </ul>
          </Section>
        )}

        {item.action_items?.length > 0 && (
          <Section title="Action items">
            <ul className="list-disc space-y-2 pl-5 text-stone-700">
              {item.action_items.map((action, index) => (
                <li key={`${index}-${action}`}>{action}</li>
              ))}
            </ul>
          </Section>
        )}

        {item.tags?.length > 0 && (
          <Section title="Tags">
            <ul className="flex flex-wrap gap-2">
              {item.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-600"
                >
                  {tag}
                </li>
              ))}
            </ul>
          </Section>
        )}

        {item.transcript?.length > 0 && (
          <Section title="Transcript">
            <details>
              <summary className="cursor-pointer text-sm text-stone-600 hover:text-stone-900">
                Show transcript
              </summary>
              <ol className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-2 text-sm">
                {item.transcript.map((segment, index) => (
                  <li key={`${segment.start}-${index}`} className="flex gap-3 text-stone-700">
                    <span className="shrink-0 text-stone-400">{formatTime(segment.start)}</span>
                    <span>{segment.text}</span>
                  </li>
                ))}
              </ol>
            </details>
          </Section>
        )}

        <p className="text-sm text-stone-400">
          Saved {new Date(item.created_at).toLocaleString()}
        </p>
      </article>
    </Page>
  );
}

export default ItemDetail;