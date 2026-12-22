
import { useEffect, useRef, useState } from "react";
import { Link, useParams } from "react-router-dom";
import api from "../../../api/api";
import StatusLabel from "../../../components/common/StatusLabel";
import { useWorkspace } from "../../../context/useWorkspace";

const TYPE_LABELS = {
  youtube: "YouTube",
  article: "Article",
  note: "Note",
  pdf: "PDF",
};

const SOURCE_LABELS = {
  youtube: "Watch on YouTube",
  article: "Read original",
};

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b5e]";

function formatTime(seconds) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = Math.floor(seconds % 60);
  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function getYouTubeId(url) {
  if (!url) return null;

  try {
    const parsed = new URL(url);

    if (parsed.hostname.includes("youtu.be")) {
      return parsed.pathname.slice(1) || null;
    }

    if (parsed.hostname.includes("youtube.com")) {
      if (parsed.pathname.startsWith("/embed/")) {
        return parsed.pathname.split("/")[2] || null;
      }

      return parsed.searchParams.get("v");
    }
  } catch {
    return null;
  }

  return null;
}

function Page({ children }) {
  return (
    <div className="min-h-screen bg-[#f6f5f1] text-stone-900 lg:h-screen lg:overflow-hidden">
      <main className="mx-auto flex max-w-6xl flex-col px-5 py-5 lg:h-full">
        <Link
          to="/dashboard"
          className={`w-fit text-sm text-[#0f6b5e] hover:underline ${FOCUS_RING}`}
        >
          ← Back to library
        </Link>
        {children}
      </main>
    </div>
  );
}

function Media({ youtubeId, item }) {
  if (youtubeId) {
    return (
      <div className="aspect-video w-full shrink-0 overflow-hidden rounded-2xl bg-stone-200">
        <iframe
          title={item.title}
          src={`https://www.youtube.com/embed/${youtubeId}`}
          allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="h-full w-full"
        />
      </div>
    );
  }

  if (item.thumbnail) {
    return (
      <img
        src={item.thumbnail}
        alt=""
        className="aspect-video w-full shrink-0 rounded-2xl bg-stone-200 object-cover"
      />
    );
  }

  return null;
}

function TranscriptDrawer({ segments, onClose }) {
  const closeRef = useRef(null);

  useEffect(() => {
    closeRef.current?.focus();

    function onKey(event) {
      if (event.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <button
        type="button"
        aria-label="Close transcript"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-stone-900/30"
        tabIndex={-1}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label="Transcript"
        className="relative flex h-full w-full max-w-md flex-col bg-white shadow-xl"
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <h2 className="text-base font-semibold">Transcript</h2>

          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className={`rounded-full border border-stone-300 px-3 py-1 text-sm text-stone-700 hover:bg-stone-50 ${FOCUS_RING}`}
          >
            Close
          </button>
        </div>

        <ol className="flex-1 space-y-3 overflow-y-auto px-5 py-4 text-sm leading-relaxed">
          {segments.map((segment, index) => (
            <li
              key={`${segment.start}-${index}`}
              className="flex gap-4 text-stone-700"
            >
              <span className="w-10 shrink-0 tabular-nums text-[#0f6b5e]">
                {formatTime(segment.start)}
              </span>
              <span>{segment.text}</span>
            </li>
          ))}
        </ol>
      </aside>
    </div>
  );
}

function BulletList({ items }) {
  return (
    <ul className="mt-2 space-y-2">
      {items.map((text, index) => (
        <li
          key={`${index}-${text}`}
          className="flex gap-3 text-sm leading-relaxed text-stone-700"
        >
          <span
            className="mt-[0.55em] h-1.5 w-1.5 shrink-0 rounded-full bg-[#0f6b5e]"
            aria-hidden="true"
          />
          <span>{text}</span>
        </li>
      ))}
    </ul>
  );
}

function ItemDetail() {
  const { itemId } = useParams();
  const { activeWorkspaceId, loading: workspaceLoading } = useWorkspace();

  const [item, setItem] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [transcriptOpen, setTranscriptOpen] = useState(false);

  useEffect(() => {
    if (workspaceLoading) return;

    let active = true;
    let timer;

    setLoading(true);
    setItem(null);
    setError("");

    async function loadItem() {
      try {
        const params = activeWorkspaceId
          ? { organization_id: activeWorkspaceId }
          : {};

        const response = await api.get(`/items/${itemId}`, { params });

        if (!active) return;

        setItem(response.data);
        setError("");

        if (response.data.status === "processing") {
          timer = setTimeout(loadItem, 3000);
        }
      } catch {
        if (active) {
          setError("Could not load this item. Please try again.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadItem();

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [itemId, activeWorkspaceId, workspaceLoading]);

  if (workspaceLoading || loading) {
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
    item.duration_seconds != null &&
      `${Math.max(1, Math.round(item.duration_seconds / 60))} min`,
  ].filter(Boolean);

  const youtubeId =
    item.type === "youtube" ? getYouTubeId(item.url) : null;

  const hasMedia = Boolean(youtubeId || item.thumbnail);
  const showStatus =
    item.status === "processing" || Boolean(item.error);

  const hasTranscript = item.transcript?.length > 0;

  const buttonBase = `inline-flex items-center rounded-full px-4 py-2 text-sm font-semibold transition-colors ${FOCUS_RING}`;

  return (
    <Page>
      <header className="mt-3 flex flex-col gap-3 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-medium uppercase tracking-wide text-stone-500">
            <span>{meta.join(" · ")}</span>
            {showStatus && <StatusLabel status={item.status} />}
          </div>

          <h1 className="mt-1 line-clamp-2 text-2xl font-bold leading-tight tracking-tight sm:text-3xl">
            {item.title}
          </h1>

          {item.tags?.length > 0 && (
            <ul className="mt-2 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full bg-stone-200/70 px-2.5 py-0.5 text-xs text-stone-700"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 flex-wrap gap-2">
          {hasTranscript && (
            <button
              type="button"
              onClick={() => setTranscriptOpen(true)}
              className={`${buttonBase} border border-stone-300 bg-white text-stone-700 hover:border-stone-400`}
            >
              Show transcript
            </button>
          )}

          {item.url && (
            <a
              href={item.url}
              target="_blank"
              rel="noreferrer"
              className={`${buttonBase} bg-[#0f6b5e] text-white hover:bg-[#0c574c]`}
            >
              {SOURCE_LABELS[item.type] || "Open source"}
            </a>
          )}
        </div>
      </header>

      {item.error && (
        <p
          className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm text-red-700"
          role="alert"
        >
          {item.error}
        </p>
      )}

      <div
        className={`mt-4 grid gap-4 pb-4 lg:min-h-0 lg:flex-1 ${
          hasMedia
            ? "lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
            : "mx-auto w-full max-w-3xl"
        }`}
      >
        {hasMedia && (
          <div className="flex flex-col gap-4 lg:min-h-0 lg:overflow-y-auto">
            <Media youtubeId={youtubeId} item={item} />

            {item.note && (
              <section className="rounded-2xl bg-white p-4">
                <h2 className="text-sm font-semibold">Your note</h2>
                <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-stone-700">
                  {item.note}
                </p>
              </section>
            )}
          </div>
        )}

        <div className="space-y-5 rounded-2xl bg-white p-5 lg:min-h-0 lg:overflow-y-auto">
          <section>
            <h2 className="text-base font-semibold">Summary</h2>
            <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-stone-700">
              {item.summary ||
                (item.status === "processing"
                  ? "Still processing. This page updates by itself."
                  : "No summary available.")}
            </p>
          </section>

          {item.key_points?.length > 0 && (
            <section>
              <h2 className="text-base font-semibold">Key takeaways</h2>
              <BulletList items={item.key_points} />
            </section>
          )}

          {item.action_items?.length > 0 && (
            <section>
              <h2 className="text-base font-semibold">What to do next</h2>
              <BulletList items={item.action_items} />
            </section>
          )}

          {!hasMedia && item.note && (
            <section>
              <h2 className="text-base font-semibold">Your note</h2>
              <p className="mt-1 whitespace-pre-wrap text-sm leading-relaxed text-stone-700">
                {item.note}
              </p>
            </section>
          )}
        </div>
      </div>

      {transcriptOpen && hasTranscript && (
        <TranscriptDrawer
          segments={item.transcript}
          onClose={() => setTranscriptOpen(false)}
        />
      )}
    </Page>
  );
}

export default ItemDetail;
