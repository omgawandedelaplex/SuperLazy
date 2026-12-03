import "remixicon/fonts/remixicon.css";

function Notecard({ items }) {
  const icons = {
    youtube: "ri-youtube-line",
    article: "ri-article-line",
    note: "ri-sticky-note-line",
  };

  return items.map((item) => (
    <article
      key={item.id}
      className="mt-4 w-full overflow-hidden rounded-lg border-2 border-gray-300 sm:w-72"
    >
      <a
        href={item.url}
        target="_blank"
        rel="noreferrer"
        className="flex h-32 items-center justify-center border-b border-gray-300 bg-gray-100"
        aria-label={`Open ${item.title}`}
      >
        <i
          className={`${icons[item.type] || "ri-link"} text-5xl text-blue-700`}
          aria-hidden="true"
        />
      </a>
      <div className="p-4">
        <p className="mb-1 text-sm font-semibold capitalize text-stone-500">
          {item.type} · {item.status}
        </p>
        <h3 className="font-bold">{item.title}</h3>
        <p className="mt-2 text-sm text-stone-600">
          {item.summary ||
            (item.status === "processing"
              ? "Your item is being processed."
              : item.status === "failed"
                ? "Processing failed."
                : "No summary available.")}
        </p>
        {item.tags?.length > 0 && (
          <ul className="mt-3 flex flex-wrap gap-2">
            {item.tags.map((tag) => (
              <li
                key={tag}
                className="rounded-full bg-blue-50 px-2 py-1 text-xs text-blue-700"
              >
                {tag}
              </li>
            ))}
          </ul>
        )}
      </div>
    </article>
  ));
}

export default Notecard;
