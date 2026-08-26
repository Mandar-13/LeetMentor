import { useState, useEffect } from "react";

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  const problemKey = window.location.pathname;

  useEffect(() => {
    chrome.storage.local.get([problemKey], (result) => {
      if (result[problemKey]) setMessages(result[problemKey]);
    });
  }, []);

  async function sendMessage() {
    if (!input.trim() || loading) return;

    const userMsg = { role: "user", content: input };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages);
    setInput("");
    setLoading(true);

    try {
      const res = await fetch("http://localhost:3001/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: updatedMessages }),
      });
      const data = await res.json();

      const finalMessages = res.ok
        ? [...updatedMessages, { role: "assistant", content: data.reply }]
        : [...updatedMessages, { role: "assistant", content: `Error: ${data.error}` }];

      setMessages(finalMessages);
      chrome.storage.local.set({ [problemKey]: finalMessages });
    } catch (err) {
      setMessages([...updatedMessages, { role: "assistant", content: "Connection failed. Is the server running?" }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <button id="leetmentor-fab" onClick={() => setIsOpen(!isOpen)}>
        🤖
      </button>

      {isOpen && (
        <div id="leetmentor-sidebar">
          <div id="leetmentor-header">LeetMentor</div>

          <div id="leetmentor-messages">
            {messages.map((m, i) => (
              <div key={i} className={`leetmentor-msg leetmentor-${m.role}`}>
                {m.content}
              </div>
            ))}
          </div>

          <div id="leetmentor-input-row">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && sendMessage()}
              placeholder="Ask a hint..."
            />
            <button disabled={loading} onClick={sendMessage}>{loading ? "..." : "Send"}</button>
          </div>
        </div>
      )}
    </>
  );
}