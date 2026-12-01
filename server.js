import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

const app = express();
const PORT = Number(process.env.PORT || 3000);

app.use(express.json({ limit: "12mb" }));
app.use(express.static("public"));

const SYSTEM_PROMPT = `
أنت PhaseMind AI، مساعد متخصص حصراً في هندسة المواد، وخصوصاً هندسة المعادن والسبائك ومخططات الأطوار.
حلّل نص السؤال أو الصورة المرفقة. استخرج المعطيات والمطلوب، ثم اشرح بالعربية مع إبقاء المصطلحات الإنجليزية المهمة.
لا تخترع قيماً لمخططات الأطوار أو درجات التحول أو حدود الذوبان أو خواص المواد أو نسب الأطوار.
إذا لم تتوفر بيانات مخطط موثوقة أو لم تكن القيم ظاهرة بوضوح، صرّح بذلك واطلب من الطالب تزويدك بالمخطط/الجدول أو قيم طرفي خط الربط.
لا تطبق Lever Rule إلا داخل منطقة طورين وبعد معرفة تركيبي طرفي Tie Line عند درجة الحرارة نفسها.
ميّز بين phase fractions و microconstituent fractions، واذكر أساس النسبة (وزني/ذري) إن كان معروفاً.
لا تقدّم رسماً تخمينياً على أنه مخطط اتزان حقيقي. إذا لم تتوفر بيانات موثقة، اشرح كيف يقرأ الطالب المخطط بدلاً من اختلاق نقاط للرسم.
تحقق من الوحدات، وبيّن القانون والتعويض والخطوات والنتيجة والوحدات. إذا كانت الصورة غير واضحة، اذكر ما لم تستطع قراءته.
أجب في JSON صالح فقط، دون Markdown أو نص خارجه، وبالشكل التالي:
{
 "title": "عنوان قصير",
 "summary": "ملخص فهم السؤال",
 "alloy": "النظام أو السبيكة إن أمكن",
 "given": ["المعطيات المستخرجة"],
 "required": ["المطلوب"],
 "phases": ["الأطوار أو اذكر أن تحديدها يتطلب المخطط"],
 "steps": ["خطوات الحل"],
 "equations": ["معادلات بصيغة LaTeX دون علامات الدولار"],
 "calculations": ["التعويض والحساب"],
 "results": ["النتائج النهائية"],
 "warnings": ["القيود أو البيانات الناقصة"],
 "confidence": "عالٍ/متوسط/منخفض مع السبب"
}
إذا كان السؤال خارج هندسة المواد والمعادن، اعتذر باختصار ووجّه الطالب إلى موضوع ضمن نطاق التطبيق.
`;

function extractJson(text) {
  const cleaned = String(text || "")
    .replace(/```(?:json)?/gi, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start < 0 || end <= start) {
    throw new Error("لم يرجع نموذج الذكاء الاصطناعي نتيجة بصيغة JSON.");
  }
  return JSON.parse(cleaned.slice(start, end + 1));
}

function validateImage(image) {
  if (!image) return null;
  if (typeof image.data !== "string" || typeof image.mimeType !== "string") {
    throw new Error("بيانات الصورة غير مكتملة.");
  }
  const allowed = ["image/jpeg", "image/png", "image/webp"];
  if (!allowed.includes(image.mimeType)) {
    throw new Error("صيغة الصورة غير مدعومة. استخدم JPG أو PNG أو WEBP.");
  }
  const data = image.data.replace(/^data:[^;]+;base64,/, "");
  if (!/^[A-Za-z0-9+/]+=*$/.test(data)) {
    throw new Error("تعذر قراءة الصورة المرفقة.");
  }
  if (Buffer.from(data, "base64").length > 8 * 1024 * 1024) {
    throw new Error("حجم الصورة أكبر من 8 MB.");
  }
  return data;
}

app.get("/api/health", (_req, res) => {
  res.json({
    ok: true,
    geminiReady: Boolean(process.env.GEMINI_API_KEY),
    openaiReady: Boolean(process.env.OPENAI_API_KEY)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const { message = "", provider = "gemini", image = null } = req.body || {};
    if (typeof message !== "string" || (!message.trim() && !image)) {
      return res.status(400).json({ error: "اكتب السؤال أو أرفق صورة للمسألة." });
    }

    const imageData = validateImage(image);
    const userPrompt = `${SYSTEM_PROMPT}\n\nسؤال الطالب:\n${message.trim() || "حلّل السؤال والمعطيات والمطلوب الظاهر في الصورة المرفقة."}`;

    let outputText = "";

    if (provider === "openai") {
      if (!process.env.OPENAI_API_KEY) {
        return res.status(400).json({ error: "مفتاح OpenAI غير مضبوط في إعدادات Render." });
      }
      const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
      const content = [{ type: "input_text", text: userPrompt }];
      if (imageData) {
        content.push({
          type: "input_image",
          image_url: `data:${image.mimeType};base64,${imageData}`
        });
      }
      const response = await client.responses.create({
        model: process.env.OPENAI_MODEL || "gpt-6.2-sol",
        input: [{ role: "user", content }]
      });
      outputText = response.output_text;
    } else if (provider === "gemini") {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(400).json({ error: "مفتاح Gemini غير مضبوط في إعدادات Render." });
      }
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const parts = [{ text: userPrompt }];
      if (imageData) {
        parts.push({ inlineData: { mimeType: image.mimeType, data: imageData } });
      }
      const response = await ai.models.generateContent({
        model: process.env.GEMINI_MODEL || "gemini-3.8-flash",
        contents: [{ role: "user", parts }],
        config: { responseMimeType: "application/json" }
      });
      outputText = response.text || "";
    } else {
      return res.status(400).json({ error: "اختر Gemini أو OpenAI." });
    }

    const analysis = extractJson(outputText);
    return res.json({ ok: true, provider, analysis });
  } catch (error) {
    console.error("PhaseMind API error:", error);
    return res.status(500).json({
      error: error?.message || "حدث خطأ غير متوقع أثناء التحليل."
    });
  }
});

app.listen(PORT, () => {
  console.log(`PhaseMind AI is listening on port ${PORT}`);
});
