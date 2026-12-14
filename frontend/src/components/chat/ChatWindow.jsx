
import { useState } from "react";

import ChatMessage from "./ChatMessage";
import api from "../../api/api";

function ChatWindow() {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const sendMessage = async (e) => {
    e.preventDefault();

    const message = input.trim();

    if (!message || loading) return;

    // Display user's message immediately
    setMessages((prev) => [
      ...prev,
      { message, sender: "user" },
    ]);

    setInput("");
    setLoading(true);
    setError("");

    try {
      const response = await api.post("/chat", {
        message: message,
      });

      // Display AI response
      setMessages((prev) => [
        ...prev,
        {
          message: response.data.answer,
          sender: "ai",
        },
      ]);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
        "Something went wrong. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col h-[80vh] max-w-4xl mx-auto bg-white border rounded-xl shadow-sm">

      {/* Header */}
      <div className="border-b p-4">
        <h2 className="text-xl font-semibold">
          SecondBrain AI
        </h2>
        <p className="text-sm text-gray-500">
          Ask anything and start a conversation.
        </p>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-5">
        {messages.length === 0 && (
          <div className="h-full flex items-center justify-center text-gray-400">
            Start a conversation with your AI assistant.
          </div>
        )}

        {messages.map((msg, index) => (
          <ChatMessage
            key={index}
            message={msg.message}
            sender={msg.sender}
          />
        ))}

        {loading && (
          <div className="text-sm text-gray-500 mb-4">
            AI is thinking...
          </div>
        )}

        <div />
      </div>

      {/* Error */}
      {error && (
        <p className="px-4 text-sm text-red-500">
          {error}
        </p>
      )}

      {/* Input */}
      <form
        onSubmit={sendMessage}
        className="border-t p-4 flex gap-3"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask something..."
          disabled={loading}
          className="flex-1 border rounded-lg px-4 py-3 outline-none focus:ring-2 focus:ring-blue-500"
        />

        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="bg-blue-600 text-white px-6 rounded-lg hover:bg-blue-700 disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}

export default ChatWindow;
