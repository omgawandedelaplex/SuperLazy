import { useEffect, useRef, useState } from "react";

import ChatMessage from "./ChatMessage";
import api from "../../api/api";

const SUGGESTIONS = [
  "Summarize my latest video",
  "What were the main points about this topic?",
  "Find where I talked about a specific idea",
];

// Height of the navbar above this page. Adjust if your navbar is taller or shorter.
const NAV_HEIGHT = "4rem";

const STORAGE_PREFIX = "secondbrain-chat";
const MAX_STORED_MESSAGES = 100;

// crypto.randomUUID only exists on HTTPS/localhost, so fall back to getRandomValues
function newId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

function formatTimestamp(seconds) {
  if (seconds == null) return null;

  const totalSeconds = Math.floor(seconds);
  const minutes = Math.floor(totalSeconds / 60);
  const remainingSeconds = totalSeconds % 60;

  const hours = Math.floor(minutes / 60);
  const remainingMinutes = minutes % 60;

  if (hours > 0) {
    return `${String(hours).padStart(2, "0")}:${String(
      remainingMinutes,
    ).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
  }

  return `${String(minutes).padStart(2, "0")}:${String(
    remainingSeconds,
  ).padStart(2, "0")}`;
}

function loadChat(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (
      saved &&
      Array.isArray(saved.messages) &&
      typeof saved.conversationId === "string"
    ) {
      return saved;
    }
  } catch {
    /* storage blocked or data corrupted: start fresh */
  }
  return null;
}

function Spark({ className = "" }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden="true"
      className={className}
      fill="currentColor"
    >
      <path d="M12 1.5c.6 5.6 4.9 9.9 10.5 10.5-5.6.6-9.9 4.9-10.5 10.5C11.4 16.9 7.1 12.6 1.5 12 7.1 11.4 11.4 7.1 12 1.5Z" />
    </svg>
  );
}

function Composer({ input, setInput, onSend, loading, inputRef }) {
  // Grow the text box with its content, up to a limit
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [input, inputRef]);

  const handleKeyDown = (e) => {
    // Enter sends, Shift+Enter adds a new line
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      onSend(input);
    }
  };

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        onSend(input);
      }}
      className="flex items-end gap-2 rounded-2xl border border-gray-300/70 bg-white p-3 shadow-sm focus-within:border-teal-700 focus-within:ring-2 focus-within:ring-teal-700/20"
    >
      <textarea
        ref={inputRef}
        rows={1}
        autoFocus
        value={input}
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={handleKeyDown}
        placeholder="Ask about your videos..."
        aria-label="Your question"
        disabled={loading}
        className="max-h-[200px] flex-1 resize-none bg-transparent px-2 py-1.5 text-[16px] text-gray-900 outline-none placeholder:text-gray-400 disabled:opacity-60"
      />
      <button
        type="submit"
        disabled={loading || !input.trim()}
        aria-label="Send message"
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-teal-700 text-white hover:bg-teal-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-30"
      >
        <svg
          viewBox="0 0 24 24"
          aria-hidden="true"
          className="h-5 w-5"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M12 19V5M5 12l7-7 7 7" />
        </svg>
      </button>
    </form>
  );
}

// Pass userId so different accounts on one browser keep separate chats.
function ChatWindow({ userId, organizationId = null }) {
  const storageKey = `${STORAGE_PREFIX}:${userId ?? "guest"}:${organizationId ?? "personal"}`;
  const [saved] = useState(() => loadChat(storageKey));

  const [messages, setMessages] = useState(saved?.messages ?? []);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [lastMessage, setLastMessage] = useState("");
  const [conversationId, setConversationId] = useState(
    () => saved?.conversationId ?? newId(),
  );

  const bottomRef = useRef(null);
  const inputRef = useRef(null);

  // Save the chat in this browser
  useEffect(() => {
    try {
      if (messages.length === 0) {
        localStorage.removeItem(storageKey);
      } else {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            conversationId,
            messages: messages.slice(-MAX_STORED_MESSAGES),
          }),
        );
      }
    } catch {
      /* storage full or blocked: the chat still works, it just won't persist */
    }
  }, [messages, conversationId, storageKey]);

  // Keep the newest message in view
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth", block: "end" });
  }, [messages, loading]);

  const send = async (text, { retry = false } = {}) => {
    const message = text.trim();
    if (!message || loading) return;

    if (!retry) {
      setMessages((prev) => [...prev, { message, sender: "user" }]);
      setInput("");
    }

    setLastMessage(message);
    setLoading(true);
    setError("");

    try {
      const response = await api.post("/chat", {
        message,
        conversation_id: conversationId,
        organization_id: organizationId,
      });

      setMessages((prev) => [
        ...prev,
        {
          message: response.data.answer,
          sender: "ai",
          citations: response.data.citations ?? [],
        },
      ]);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          "Couldn't get an answer. Check your connection and try again.",
      );
    } finally {
      setLoading(false);
      inputRef.current?.focus();
    }
  };

  const newChat = () => {
    setMessages([]);
    setError("");
    setInput("");
    setConversationId(newId());
  };

  const isEmpty = messages.length === 0 && !loading;

  return (
    <div
      className="flex flex-col bg-white"
      style={{ minHeight: `calc(100dvh - ${NAV_HEIGHT})` }}
    >
      {/* Top bar */}
      <header className="flex items-center justify-between px-4 py-3 sm:px-6">
        <div className="flex items-center gap-2 text-gray-900">
          <Spark className="h-5 w-5 text-teal-700" />
          <span className="text-lg">SecondBrain</span>
        </div>
        <button
          type="button"
          onClick={newChat}
          disabled={isEmpty}
          className="rounded-lg px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:cursor-not-allowed disabled:opacity-40"
        >
          New chat
        </button>
      </header>

      {isEmpty ? (
        /* Empty state: greeting with the input in the middle */
        <main className="flex flex-1 flex-col items-center justify-center px-4 pb-24">
          <div className="flex items-center gap-3">
            <Spark className="h-8 w-8 text-teal-700" />
            <h1 className="text-3xl text-gray-800 sm:text-4xl">
              What do you want to know?
            </h1>
          </div>
          <div className="mt-8 w-full max-w-2xl">
            <Composer
              input={input}
              setInput={setInput}
              onSend={send}
              loading={loading}
              inputRef={inputRef}
            />
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              {SUGGESTIONS.map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => send(s)}
                  className="rounded-full border border-gray-300/70 px-3.5 py-1.5 text-sm text-gray-600 hover:bg-gray-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700"
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        </main>
      ) : (
        <>
          {/* Conversation */}
          <main
            className="flex-1"
            role="log"
            aria-live="polite"
            aria-label="Conversation"
          >
            <div className="mx-auto w-full max-w-3xl px-4 pb-4 pt-6">
              {messages.map((msg, index) => (
                <div key={index}>
                  <ChatMessage message={msg.message} sender={msg.sender} />

                  {msg.sender === "ai" && msg.citations?.length > 0 && (
                    <div className="mb-8 ml-2 mt-3 border-l-2 border-teal-700/30 pl-4">
                      <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
                        Sources
                      </p>

                      <div className="flex flex-col gap-2">
                        {msg.citations.map((citation) => (
                          <div
                            key={citation.source_id}
                            className="rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
                          >
                            <p className="text-sm font-medium text-gray-800">
                              {citation.title}
                            </p>

                            <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                              <span>{citation.source_id}</span>

                              {citation.content_type === "video" &&
                                citation.timestamp != null && (
                                  <span className="rounded-md bg-teal-100 px-2 py-1 font-medium text-teal-800">
                                    <svg
                                      className="mr-1 inline h-3 w-3"
                                      viewBox="0 0 24 24"
                                      fill="currentColor"
                                    >
                                      <path d="M8 5v14l11-7z" />
                                    </svg>
                                    {citation.timestamp_formatted ||
                                      formatTimestamp(citation.timestamp)}
                                  </span>
                                )}

                              {citation.content_type === "pdf" &&
                                citation.page_number != null && (
                                  <span>Page {citation.page_number}</span>
                                )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}

              {loading && (
                <div
                  className="mb-8"
                  role="status"
                  aria-label="Searching your videos"
                >
                  <Spark className="h-5 w-5 text-teal-700 motion-safe:animate-pulse" />
                </div>
              )}
            </div>
          </main>

          {/* Input docked at the bottom */}
          <div className="sticky bottom-0 mx-auto w-full max-w-3xl bg-white px-4 pb-4 pt-2">
            {error && (
              <div
                role="alert"
                className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700"
              >
                <span>{error}</span>
                <button
                  type="button"
                  onClick={() => send(lastMessage, { retry: true })}
                  className="shrink-0 font-medium underline hover:no-underline"
                >
                  Try again
                </button>
              </div>
            )}
            <Composer
              input={input}
              setInput={setInput}
              onSend={send}
              loading={loading}
              inputRef={inputRef}
            />
            <p className="mt-2 text-center text-xs text-gray-400">
              SecondBrain can make mistakes. Check important information.
            </p>
          </div>
        </>
      )}

      <div ref={bottomRef} />
    </div>
  );
}

export default ChatWindow;
