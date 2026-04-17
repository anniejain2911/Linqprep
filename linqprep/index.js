require("dotenv").config();
const express = require("express");
const axios = require("axios");

const app = express();
app.use(express.json());

const PORT = process.env.PORT || 3000;

const sessions = new Map();

function getSession(userKey) {
  if (!sessions.has(userKey)) {
    sessions.set(userKey, { stage: "idle" });
  }
  return sessions.get(userKey);
}

function updateSession(userKey, updates) {
  const current = getSession(userKey);
  sessions.set(userKey, { ...current, ...updates });
}

function resetSession(userKey) {
  sessions.set(userKey, { stage: "idle" });
}

async function sendMessageToChat(chatId, text) {
  const response = await axios.post(
    `https://api.linqapp.com/api/partner/v3/chats/${chatId}/messages`,
    {
      message: {
        parts: [{ type: "text", value: text }],
      },
    },
    {
      headers: {
        Authorization: `Bearer ${process.env.LINQ_API_TOKEN}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
    }
  );

  return response.data;
}

app.get("/", (_req, res) => {
  res.send("LinqPrep is running");
});

app.post("/webhook/linq", async (req, res) => {
  console.log("=== WEBHOOK RECEIVED ===");
  console.dir(req.body, { depth: null });

  res.status(200).json({ ok: true });

  try {
    const eventType = req.body?.event_type;
    const data = req.body?.data || {};

    if (eventType !== "message.received") {
      console.log(`Ignoring event type: ${eventType}`);
      return;
    }

    const chatId = data?.chat?.id;
    const from = data?.sender_handle?.handle;
    const parts = data?.parts || [];

    const textPart = parts.find((part) => part.type === "text");
    const incomingText = (textPart?.value || "").trim();

    if (!chatId || !from || !incomingText) {
      console.log("Missing chatId, from, or text in webhook payload");
      return;
    }

    const session = getSession(from);
    const lower = incomingText.toLowerCase();

    let reply = "";

    if (
      lower === "hi" ||
      lower === "hello" ||
      lower === "start" ||
      lower === "reset"
    ) {
      resetSession(from);
      reply =
        "Hi! I’m LinqPrep, your interview copilot over iMessage.\n\nPaste a job description, and I’ll summarize the role, identify what matters most, and help you prepare tailored answers.";
    } else if (session.stage === "idle") {
      updateSession(from, {
        stage: "got_jd",
        lastJobDescription: incomingText,
      });

      reply =
        "Got it — this looks like a software engineering role focused on strong coding fundamentals, collaboration, and building product features.\n\nNow send me 3 to 5 bullets about your background, or paste a short resume summary.";
    } else if (session.stage === "got_jd") {
      updateSession(from, {
        stage: "got_background",
        lastBackground: incomingText,
      });

      reply =
        "Perfect. Based on this, I can help with:\n1. Tell me about yourself\n2. Why this role\n3. Top recruiter questions\n4. Strongest points to emphasize\n\nReply with 1, 2, 3, or 4.";
    } else if (session.stage === "got_background") {
      if (lower === "1") {
        reply =
          "Here’s a tailored Tell me about yourself answer:\n\nI’m currently pursuing my MS in Computer Science at NYU, and before that I spent about two years at BlackRock as a software engineer. In that role, I worked on backend and full-stack systems and got experience building real production features and collaborating across teams. Over time, I realized I’m especially motivated by product-focused engineering work where I can combine strong technical fundamentals with user impact. That’s why this role stood out to me — it feels like a strong fit for both my past experience and the kind of engineer I want to keep becoming.\n\nReply SHORTER, MORE HUMAN, or CONFIDENT for a rewrite.";
      } else if (lower === "2") {
        reply =
          "Here’s a strong Why this role answer:\n\nThis role stands out to me because it combines strong engineering fundamentals with real product impact. I’m especially interested in opportunities where I can build useful systems, collaborate closely with a team, and keep growing as an engineer. Based on both my background and what this role is asking for, it feels like the kind of environment where I could contribute meaningfully while continuing to learn a lot.\n\nReply SHORTER, MORE HUMAN, or CONFIDENT for a rewrite.";
      } else if (lower === "3") {
        reply =
          "Three likely recruiter questions for this role:\n1. Tell me about yourself.\n2. Why are you interested in this role and company?\n3. Can you tell me about a project you’re proud of?\n\nReply with 1, 2, or 3 and I’ll help draft an answer.";
      } else if (lower === "4") {
        reply =
          "Strongest points to emphasize:\n- You have real engineering experience beyond coursework.\n- You’ve worked across backend and full-stack systems.\n- You bring both technical depth and product mindset.\n- You’re comfortable learning quickly and contributing early.\n\nReply SHORTER or MORE SPECIFIC if you want this refined.";
      } else if (lower === "shorter") {
        reply =
          "Here’s a shorter version:\n\nI’m currently pursuing my MS in Computer Science at NYU, and before that I worked for about two years at BlackRock as a software engineer. I’ve built backend and full-stack systems, and I’m especially excited by product-focused engineering roles where I can combine strong technical work with real user impact.";
      } else if (lower === "more human") {
        reply =
          "Here’s a more natural version:\n\nI’m currently doing my MS in Computer Science at NYU, and before that I spent about two years at BlackRock as a software engineer. A lot of my experience has been in backend and full-stack development, and that helped me realize I really enjoy building things that are both technically solid and genuinely useful for users. I’m looking for a role where I can keep learning, work with a strong team, and contribute in a meaningful way from the start.";
      } else if (lower === "confident") {
        reply =
          "Here’s a more confident version:\n\nI’m currently pursuing my MS in Computer Science at NYU, and I bring about two years of software engineering experience from BlackRock, where I worked on backend and full-stack systems in production. That experience gave me a strong foundation in building reliable software, collaborating across teams, and owning work from implementation through delivery. I’m excited about this role because it aligns well with both my background and the kind of product-focused engineer I want to continue becoming.";
      } else if (lower === "more specific") {
        reply =
          "Here’s a more specific version:\n\nYou can emphasize your two years of engineering experience at BlackRock, your work on backend and full-stack systems, your strength in Java, React, Node.js, and AWS, and the fact that you’re now building on that with an MS in Computer Science at NYU. Together, that shows both real-world experience and continued growth.";
      } else {
        reply =
          "Reply with 1, 2, 3, or 4. You can also send SHORTER, MORE HUMAN, CONFIDENT, RESET, or MORE SPECIFIC.";
      }
    }

    if (reply) {
      const response = await sendMessageToChat(chatId, reply);
      console.log("Sent message:", response);
    }
  } catch (error) {
    console.error("Webhook handling error:");
    console.error(error.response?.data || error.message || error);
  }
});

app.listen(PORT, () => {
  console.log(`Server running on http://localhost:${PORT}`);
});