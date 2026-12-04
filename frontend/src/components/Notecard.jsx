import "remixicon/fonts/remixicon.css";
import { Link } from "react-router-dom";
import StatusLabel from "./StatusLabel";

const TYPE_ICONS = {
  youtube: "ri-youtube-line",
  article: "ri-article-line",
  note: "ri-sticky-note-line",
};

function summaryText(item) {
  if (item.summary) return item.summary;
  if (item.status === "processing") return "Reading and summarizing this item...";
  if (item.status === "failed") return item.error || "Processing failed.";
  return "No summary available.";
}

function Notecard({ items }) {
  return items.map((item) => (
    <article
      key={item.id}
      className="flex flex-col overflow-hidden rounded-xl border border-stone-200 bg-white transition hover:border-stone-300 hover:shadow-sm"
    >
      <Link
        to={`/items/${item.id}`}
        className="block flex-1 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-stone-900"
        aria-label={`View details for ${item.title}`}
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

        <div className="p-4">
          <StatusLabel status={item.status} />
          <h3 className="mt-2 line-clamp-2 font-semibold text-stone-900">{item.title}</h3>
          <p className="mt-1 line-clamp-3 text-sm text-stone-600">{summaryText(item)}</p>

          {item.tags?.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {item.tags.map((tag) => (
                <li
                  key={tag}
                  className="rounded-full bg-stone-100 px-2 py-0.5 text-xs text-stone-600"
                >
                  {tag}
                </li>
              ))}
            </ul>
          )}
        </div>
      </Link>

      {item.url && (
        <a
          href={item.url}
          target="_blank"
          rel="noreferrer"
          className="border-t border-stone-100 px-4 py-2 text-sm text-stone-500 hover:text-stone-900"
        >
          Open source
        </a>
      )}
    </article>
  ));
}

export default Notecard;