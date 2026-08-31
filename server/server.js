require("dotenv").config(); // load .env so process.env.GEMINI_API_KEY works

const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY; // secret key — never sent to the browser
const MODEL = "gemini-flash-lite-latest"; // alias model, won't break when Google retires a version
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

app.use(cors()); // allow the extension (different origin) to call this server
app.use(express.json({ limit: "1mb" })); // parse incoming JSON into req.body

// simple check to confirm the server is alive, no Gemini call needed
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// main proxy endpoint — extension sends the whole conversation here
app.post("/chat", async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: "Server misconfigured: missing GEMINI_API_KEY" });
    }

    const { messages, problemContext } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "messages array is required" });
    }

    // translate our simple {role, content} shape into Gemini's {role, parts} shape
    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

    // mentor persona + optional problem context, sent separately from the chat itself
    const systemInstruction = {
      parts: [
        {
          text:
            "You are LeetMentor, a helpful coding mentor embedded in LeetCode. " +
            "Guide the user toward the solution with hints, explanations, and reasoning. " +
            "Avoid dumping full code unless explicitly asked. Be concise and encouraging." +
            (problemContext ? `\n\nCurrent problem context:\n${problemContext}` : ""),
        },
      ],
    };

    // abort the request if Gemini takes longer than 20s, so we never hang forever
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000);

    let response;
    try {
      response = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents, systemInstruction }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const data = await response.json();

    // Gemini returned an error (bad key, rate limit, overload) — relay it, don't crash
    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(response.status).json({ error: data.error?.message || "Gemini API error" });
    }

    // dig the actual reply text out of Gemini's nested response structure
    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reply) {
      return res.status(502).json({ error: "No reply from Gemini", raw: data });
    }

    res.json({ reply }); // clean shape sent back to the extension
  } catch (err) {
    console.error("Server error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(PORT, () => {
  console.log(`LeetMentor server running on http://localhost:${PORT}`);
});