import { useState } from "react";
import ReactMarkdown from "react-markdown";

function ChatMessage({ message, sender }) {
  const [copied, setCopied] = useState(false);

  if (sender === "user") {
    return (
      <div className="mb-6 flex justify-end">
        <div className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl bg-gray-100 px-4 py-2.5 text-[16px] leading-7 text-gray-900">
          {message}
        </div>
      </div>
    );
  }

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard can be blocked; ignore */
    }
  };

  return (
    <div className="group mb-8">
      <div
        className="break-words text-[17px] leading-8 text-gray-900
          [&_p]:mb-4 [&_p:last-child]:mb-0
          [&_ul]:mb-4 [&_ul]:list-disc [&_ul]:pl-6
          [&_ol]:mb-4 [&_ol]:list-decimal [&_ol]:pl-6
          [&_li]:mb-1.5
          [&_strong]:font-semibold
          [&_code]:rounded [&_code]:bg-gray-100 [&_code]:px-1 [&_code]:py-0.5 [&_code]:font-mono [&_code]:text-sm
          [&_a]:text-teal-700 [&_a]:underline"
      >
        <ReactMarkdown>{message}</ReactMarkdown>
      </div>
      <button
        type="button"
        onClick={copy}
        className="mt-2 rounded text-sm text-gray-400 opacity-0 transition-opacity hover:text-gray-700 focus-visible:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 group-hover:opacity-100"
      >
        {copied ? "Copied" : "Copy"}
      </button>
    </div>
  );
}

export default ChatMessage;