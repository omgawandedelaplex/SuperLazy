const FOCUS_RING =
  "focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0f6b5e]";

const FIELD =
  "rounded-xl border border-stone-300 bg-white px-4 text-stone-900 placeholder:text-stone-500 focus:border-[#0f6b5e] focus:outline-none focus:ring-2 focus:ring-[#0f6b5e]/20";

export default function SaveContentForm({
  fileInputRef,
  url,
  note,
  noteOpen,
  pdfFile,
  saving,
  onUrlChange,
  onNoteChange,
  onNoteToggle,
  onFileSelect,
  onRemoveFile,
  onSubmit,
}) {
  const noteLabel = noteOpen
    ? "Hide note"
    : note.trim()
      ? "Edit note"
      : "Add note";

  return (
    <form
      onSubmit={onSubmit}
      className="mt-4 rounded-2xl bg-white p-3 ring-1 ring-stone-200/80"
    >
      <div className="flex flex-col gap-3 sm:flex-row">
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
            onChange={(event) => onUrlChange(event)}
            disabled={!!pdfFile || saving}
            className={`min-h-11 w-full pl-11 disabled:bg-stone-100 disabled:text-stone-400 ${FIELD}`}
            placeholder="Paste a YouTube or article link"
            aria-label="YouTube or article link"
          />
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".pdf,application/pdf"
          onChange={onFileSelect}
          className="hidden"
          aria-label="Select PDF file"
        />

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

        <button
          type="button"
          onClick={onNoteToggle}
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

        <button
          type="submit"
          disabled={saving || (!url.trim() && !pdfFile)}
          className={`min-h-11 rounded-xl bg-[#0f6b5e] px-7 font-semibold text-white transition-colors hover:bg-[#0c574c] disabled:cursor-not-allowed disabled:opacity-60 ${FOCUS_RING}`}
        >
          {saving
            ? pdfFile
              ? "Uploading..."
              : "Saving..."
            : "Save"}
        </button>
      </div>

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
              <path d="M6 2.75h8l5 5V21a1 1 0 0 1-1 1H6a2 2 0 0 1-2-2V4.75a2 2 0 0 1 2-2Z" />
              <path d="M14 2.75v5h5" />
              <path d="M7 15h10M7 18h7" />
            </svg>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium">{pdfFile.name}</p>
              <p className="text-xs text-stone-500">
                {(pdfFile.size / (1024 * 1024)).toFixed(2)} MB
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onRemoveFile}
            disabled={saving}
            className="ml-3 rounded-lg p-2 text-stone-500 hover:bg-stone-200 hover:text-red-600"
            aria-label="Remove selected PDF"
          >
            ✕
          </button>
        </div>
      )}

      {noteOpen && (
        <textarea
          id="note-field"
          value={note}
          onChange={(event) => onNoteChange(event.target.value)}
          disabled={saving}
          className={`mt-3 min-h-20 w-full resize-y py-2 ${FIELD}`}
          placeholder="Optional note"
          aria-label="Optional note"
          maxLength={20000}
        />
      )}
    </form>
  );
}
