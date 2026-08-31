import { useState, useEffect } from "react";

export default function ChatWidget() {
  const [isOpen, setIsOpen] = useState(false);       // sidebar visible or not
  const [messages, setMessages] = useState([]);       // full chat history
  const [input, setInput] = useState("");             // current textbox value
  const [loading, setLoading] = useState(false);      // waiting on a Gemini reply

  const problemKey = window.location.pathname; // used to keep each problem's chat separate

  // on mount, load any previously saved history for this exact problem
  useEffect(() => {
    chrome.storage.local.get([problemKey], (result) => {
      if (result[problemKey]) setMessages(result[problemKey]);
    });
  }, []);

  async function sendMessage() {
    if (!input.trim() || loading) return;

    const userMsg = { role: "user", content: input };
    const updatedMessages = [...messages, userMsg];
    setMessages(updatedMessages); // optimistic UI — show it before the network call finishes
    setInput("");
    setLoading(true);

    try {
      // send the FULL history every time — Gemini has no memory of its own between calls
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
      chrome.storage.local.set({ [problemKey]: finalMessages }); // persist so a refresh doesn't lose it
    } catch (err) {
      // server unreachable entirely (not running, network issue, etc.)
      setMessages([...updatedMessages, { role: "assistant", content: "Connection failed. Is the server running?" }]);
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      {/* floating button — toggles the sidebar open/closed */}
      <button id="leetmentor-fab" onClick={() => setIsOpen(!isOpen)}>
        🤖
      </button>

      {isOpen && (
        <div id="leetmentor-sidebar">
          <div id="leetmentor-header">LeetMentor</div>

          <div id="leetmentor-messages">
            {/* render each message as its own bubble, styled by role (user vs assistant) */}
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