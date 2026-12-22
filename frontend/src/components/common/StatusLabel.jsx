const STYLES = {
  processing: {
    dot: "bg-amber-400 animate-pulse motion-reduce:animate-none",
    text: "Processing",
  },
  done: { dot: "bg-emerald-500", text: "Done" },
  failed: { dot: "bg-red-500", text: "Failed" },
};

function StatusLabel({ status }) {
  const style = STYLES[status] || { dot: "bg-stone-400", text: status };

  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-stone-600">
      <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
      {style.text}
    </span>
  );
}

export default StatusLabel;