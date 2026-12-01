export default async () => new Response(JSON.stringify({
  ok: true,
  geminiReady: Boolean(process.env.GEMINI_API_KEY),
  openaiReady: Boolean(process.env.OPENAI_API_KEY)
}), { headers: { "Content-Type": "application/json" } });
