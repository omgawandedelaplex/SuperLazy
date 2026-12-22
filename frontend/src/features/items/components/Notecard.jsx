import "remixicon/fonts/remixicon.css";
import { Link } from "react-router-dom";
import StatusLabel from "../../../components/common/StatusLabel";

const TYPE_ICONS = {
  youtube: "ri-youtube-line",
  article: "ri-article-line",
  note: "ri-sticky-note-line",
};

const TYPE_LABELS = { youtube: "YouTube", article: "Article", note: "Note" };

const MAX_TAGS = 3;

const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b5e]";

function summaryText(item) {
  if (item.summary) return item.summary;
  if (item.status === "processing") return "Reading and summarizing this item...";
  if (item.status === "failed") return item.error || "Processing failed.";
  return "No summary available.";
}

function metaText(item) {
  return [
    TYPE_LABELS[item.type] || item.type,
    item.duration_seconds != null && `${Math.max(1, Math.round(item.duration_seconds / 60))} min`,
  ]
    .filter(Boolean)
    .join(" · ");
}

function Notecard({ items }) {
  return items.map((item) => {
    const meta = metaText(item);
    const tags = item.tags ?? [];
    const hiddenTagCount = tags.length - MAX_TAGS;
    const showStatus = item.status === "processing" || item.status === "failed";

    return (
      <Link
        key={item.id}
        to={`/items/${item.id}`}
        aria-label={`View details for ${item.title}`}
        className={`flex flex-col overflow-hidden rounded-2xl bg-white ring-1 ring-stone-200/80 transition-shadow hover:shadow-md ${FOCUS_RING}`}
      >
        <div className="aspect-video bg-stone-100">
          {item.thumbnail ? (
            <img src={item.thumbnail} alt="" className="h-full w-full object-cover" />
          ) : (
            <div className="flex h-full items-center justify-center text-stone-400">
              <i className={`${TYPE_ICONS[item.type] || "ri-link"} text-4xl`} aria-hidden="true" />
            </div>
          )}
        </div>

        <div className="flex flex-1 flex-col p-4">
          {showStatus && (
            <div className="mb-2">
              <StatusLabel status={item.status} />
            </div>
          )}

          <h3 className="line-clamp-2 text-base font-semibold text-stone-900">{item.title}</h3>
          {meta && <p className="mt-1 text-xs text-stone-600">{meta}</p>}
          <p className="mt-2 line-clamp-2 text-sm text-stone-600">{summaryText(item)}</p>

          {tags.length > 0 && (
            <ul className="mt-auto flex flex-wrap gap-1.5 pt-3">
              {tags.slice(0, MAX_TAGS).map((tag) => (
                <li
                  key={tag}
                  className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-700"
                >
                  {tag}
                </li>
              ))}
              {hiddenTagCount > 0 && (
                <li className="rounded-full bg-stone-100 px-2.5 py-0.5 text-xs text-stone-700">
                  +{hiddenTagCount}
                </li>
              )}
            </ul>
          )}
        </div>
      </Link>
    );
  });
}

export default Notecard;