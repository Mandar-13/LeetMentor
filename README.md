# LeetMentor 🤖

An AI coding mentor that lives directly inside LeetCode. LeetMentor injects a floating chat button into LeetCode problem pages — click it, ask for a hint, and get a context-aware response powered by Google Gemini, without ever leaving the page.

Built as a **Manifest V3 Chrome/Brave extension** (React) paired with a **Node.js/Express proxy** that keeps the Gemini API key server-side.

---

## Features

- 🧩 **Manifest V3 extension** — injects a React-based chatbot directly into `leetcode.com/problems/*`
- 🔒 **Secure API proxy** — a small Express server holds the Gemini API key so it's never exposed in browser-inspectable extension code
- 💬 **Multi-turn conversation** — full message history is sent on every request, so follow-up questions stay context-aware
- 📌 **Persistent chat** — conversations are saved per-problem via `chrome.storage.local` and survive page reloads
- 🎯 **Floating button + sidebar UI** — a non-intrusive chat panel that overlays on top of LeetCode's own interface

---

## Architecture

```
┌─────────────────┐        ┌──────────────────┐        ┌─────────────┐
│  LeetCode Page   │  HTTP  │  Express Server   │  HTTPS │  Gemini API │
│  (React chat UI  │ <────> │  localhost:3001   │ <────> │  (Google)   │
│  via content     │        │  Holds API key    │        │             │
│  script)         │        │  /chat endpoint   │        │             │
└─────────────────┘        └──────────────────┘        └─────────────┘
```

The extension never talks to Gemini directly — every request is routed through the local Express proxy, which is the only place the API key exists. This matters because extension code is fully inspectable by anyone who installs it; the key would leak instantly if it lived in the client.

---

## Project Structure

```
leetmentor/
├── extension/
│   ├── manifest.json          # Extension config, permissions, content script registration
│   ├── content.js              # Bundled output (generated via esbuild — do not edit directly)
│   ├── content.css             # Styles for the floating button + sidebar
│   ├── src/
│   │   ├── content-entry.jsx   # Mounts React into the injected DOM node
│   │   └── ChatWidget.jsx      # Chat UI: state, send logic, storage, rendering
│   └── icons/icon128.png
├── server/
│   ├── server.js                # Express app: /chat and /health routes, Gemini proxy logic
│   ├── .env                     # GEMINI_API_KEY, PORT (not committed — see setup below)
│   └── package.json
└── .gitignore
```

---

## Setup

### Prerequisites
- Node.js 18+ (native `fetch` support)
- A Chromium-based browser (Chrome, Brave, Edge, etc.)
- A free [Gemini API key](https://aistudio.google.com/apikey)

### 1. Clone the repo
```bash
git clone https://github.com/Mandar-13/LeetMentor.git
cd LeetMentor
```

### 2. Set up the backend
```bash
cd server
npm install
```

Create a `.env` file in `server/`:
```env
GEMINI_API_KEY=your_actual_gemini_api_key_here
PORT=3001
```

Start the server:
```bash
node server.js
```
You should see: `LeetMentor server running on http://localhost:3001`

> Keep this terminal running — the extension depends on this server being active.

### 3. Build the extension
```bash
cd ../extension
npm install
npm run build
```
This compiles `src/*.jsx` into a single bundled `content.js` using `esbuild`. Re-run this command any time you edit a file in `src/` — `content.js` is generated, not hand-edited.

### 4. Load the extension in your browser
1. Go to `brave://extensions` (or `chrome://extensions`)
2. Enable **Developer mode**
3. Click **Load unpacked** and select the `extension/` folder
4. Open any LeetCode problem, e.g. `https://leetcode.com/problems/two-sum/`
5. Click the 🤖 button in the bottom-right corner

---

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| Extension platform | Chrome Manifest V3 | Current enforced standard; V2 is deprecated |
| UI | React 19 (hooks only) | Component-based, minimal API surface |
| Bundler | esbuild | Single binary, no heavy toolchain, fast builds, small output (~190KB) |
| Backend | Node.js + Express | Minimal, easy to reason about for a proxy role |
| AI Model | Google Gemini (`gemini-flash-lite-latest`) | Free tier; alias avoids breaking when a pinned model version is retired |
| Persistence | `chrome.storage.local` | No database needed; scoped correctly to the extension, per-problem keys |

---

## How It Works

1. User sends a message in the sidebar → appended to local React state immediately (optimistic UI)
2. The **entire conversation history** (not just the latest message) is POSTed to the Express backend, since Gemini itself is stateless between calls
3. The server reshapes the message array into Gemini's expected format, attaches a system prompt (mentor persona), and calls the Gemini API — with the key attached server-side only
4. A 20-second timeout (`AbortController`) guards against a hung request
5. The reply is extracted from Gemini's response and sent back as clean JSON
6. The extension appends the reply to the chat and saves the full thread to `chrome.storage.local`, keyed by the current problem's URL — so each problem keeps its own separate history

---

## Environment Variables

| Variable | Description |
|---|---|
| `GEMINI_API_KEY` | Your Gemini API key from [Google AI Studio](https://aistudio.google.com/apikey) |
| `PORT` | Port the Express server runs on (default: `3001`) |

`.env` is git-ignored at the project root and should never be committed.

---

## Known Limitations

- No authentication on the `/chat` endpoint — anything hitting the URL is forwarded to Gemini
- No rate limiting — a heavy user could exhaust the configured API key's quota
- Full conversation history is resent on every request, so token cost/latency grow with longer chats
- No streaming — replies arrive all at once, not token-by-token
- `problemContext` is accepted by the backend but not yet wired up from the frontend
- Not published to the Chrome Web Store; requires manual "Load unpacked" setup

---

## Roadmap

- [ ] Pass the actual problem title/description as `problemContext` so hints are automatically relevant
- [ ] Deploy the backend (serverless or hosted) so the extension works without running a local server
- [ ] Add authentication + per-user rate limiting
- [ ] Switch to Gemini's streaming endpoint for real-time token-by-token replies
- [ ] Shadow DOM isolation for the injected UI

---

## License

MIT
