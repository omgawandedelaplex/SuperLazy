export default function LibraryEmptyState({
  activeFilter,
  hasSearchResults,
}) {
  if (!hasSearchResults) {
    return (
      <div className="mt-4 rounded-2xl border border-dashed border-stone-300 px-6 py-12 text-center">
        <p className="font-semibold">No items match your search</p>
        <p className="mt-1 text-sm text-stone-600">
          Try a different word or clear the search.
        </p>
      </div>
    );
  }

  return (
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
  );
}
