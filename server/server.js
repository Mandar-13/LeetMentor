require("dotenv").config();
const express = require("express");
const cors = require("cors");

const app = express();
const PORT = process.env.PORT || 3001;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;
const MODEL = "gemini-flash-lite-latest";
const GEMINI_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Health check — quick way to confirm the server is alive
app.get("/health", (req, res) => {
  res.json({ status: "ok" });
});

// Main chat endpoint — expects { messages: [{role: "user"|"model", content: "..."}], problemContext?: string }
app.post("/chat", async (req, res) => {
  try {
    if (!GEMINI_API_KEY) {
      return res.status(500).json({ error: "Server misconfigured: missing GEMINI_API_KEY" });
    }

    const { messages, problemContext } = req.body;

    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "messages array is required" });
    }

    // Convert our simple {role, content} history into Gemini's {role, parts} format
    const contents = messages.map((m) => ({
      role: m.role === "assistant" ? "model" : "user",
      parts: [{ text: m.content }],
    }));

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

        const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 20000); // 20s max wait

    let response;
    try {
      response = await fetch(`${GEMINI_URL}?key=${GEMINI_API_KEY}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents,
          systemInstruction,
        }),
        signal: controller.signal,
      });
    } finally {
      clearTimeout(timeout);
    }

    const data = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", data);
      return res.status(response.status).json({ error: data.error?.message || "Gemini API error" });
    }

    const reply = data.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!reply) {
      return res.status(502).json({ error: "No reply from Gemini", raw: data });
    }

    res.json({ reply });
  } catch (err) {
    console.error("Server error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
});

app.listen(PORT, () => {
  console.log(`LeetMentor server running on http://localhost:${PORT}`);
});