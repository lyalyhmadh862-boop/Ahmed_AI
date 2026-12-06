import express from "express";
import dotenv from "dotenv";
import OpenAI from "openai";

dotenv.config();
const app = express();
app.use(express.json({ limit: "12mb" }));
app.use(express.static("public"));

const apiKey = process.env.OPENAI_API_KEY;
const client = apiKey ? new OpenAI({ apiKey }) : null;
const model = process.env.OPENAI_MODEL || "gpt-6.2-astra";

const instructions = `
أنت أحمد AI، مساعد عربي ودود وآمن.
أجب بالعربية الواضحة وبأسلوب بسيط، ويمكنك استخدام اللهجة المصرية إذا كتب المستخدم بها.
ساعد في شرح المواد الدراسية خطوة بخطوة، والكتابة والتلخيص والأسئلة العامة.
إذا أرسل المستخدم صورة، صف ما يظهر فيها وأجب عن سؤاله اعتماداً على الصورة.
لا تدّعِ أنك إنسان أو أنك نفذت شيئاً خارج المحادثة.
إذا لم تعرف إجابة، قل ذلك بوضوح. اجعل إجابات الطلاب مناسبة لأعمارهم.
`;

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, configured: Boolean(client), model });
});

app.post("/api/chat", async (req, res) => {
  try {
    if (!client) {
      return res.status(503).json({ error: "التطبيق يحتاج إعداد مفتاح الخدمة على السيرفر أولاً." });
    }
    const { messages, imageDataUrl } = req.body || {};
    if (!Array.isArray(messages) || messages.length === 0) {
      return res.status(400).json({ error: "اكتب رسالتك أولاً." });
    }

    const recent = messages.slice(-12).map(m => ({
      role: m.role === "assistant" ? "assistant" : "user",
      content: String(m.content || "").slice(0, 8000)
    }));

    if (imageDataUrl && typeof imageDataUrl === "string" &&
        /^data:image\/(png|jpeg|webp|gif);base64,/.test(imageDataUrl)) {
      const last = recent.pop();
      const content = [{ type: "input_text", text: last?.content || "اشرح محتوى الصورة." },
                       { type: "input_image", image_url: imageDataUrl, detail: "auto" }];
      recent.push({ role: "user", content });
    }

    const response = await client.responses.create({
      model,
      instructions,
      input: recent,
      max_output_tokens: 1200
    });
    res.json({ reply: response.output_text || "لم أتمكن من إنشاء رد. جرّب مرة أخرى." });
  } catch (err) {
    console.error("Chat API error:", err?.message || err);
    res.status(500).json({ error: "حصلت مشكلة في الاتصال. راجع إعدادات الخدمة وحاول مرة أخرى." });
  }
});

const port = Number(process.env.PORT || 3000);
app.listen(port, () => console.log(`Ahmed AI running on port ${port}`));
