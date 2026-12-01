import "dotenv/config";
import express from "express";
import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

const app=express();
app.use(express.json({limit:"1mb"}));
app.use(express.static("public"));

const instructions=`أنت مساعد متخصص في هندسة المواد ومخططات الأطوار الثنائية.
أعد JSON فقط بالشكل:
{"summary":"شرح عربي","alloy":"رمز السبيكة","alloyName":"اسمها","element":"عنصر التركيب","composition":number|null,"temperature":number|null,"phases":["الأطوار"],"steps":["خطوات"],"equations":["LaTeX"],"fractions":{"طور":0.5}|null,"confidenceNote":"مصدر/حدود الثقة","needsReference":true}
لا تخترع بيانات مخطط الأطوار أو حدود الذوبان أو نسباً كمية. لا تحسب fractions إلا إذا كانت تراكيب طرفي خط الربط معروفة من مرجع موثوق. fractions كسور بين 0 و1. اطلب القيم الناقصة. فرّق بين eutectic و isomorphous والأنظمة الأخرى. لا تطبق Lever Rule خارج منطقة طورين. أجب بالعربية مع إبقاء المصطلحات الإنجليزية المهمة.`;

function parseJSON(s){
 const t=(s||"").replace(/^```json\\s*/i,"").replace(/\\s*```$/,"").trim();
 const i=t.indexOf("{"),j=t.lastIndexOf("}");
 if(i<0||j<i)throw new Error("لم يرجع النموذج JSON صالحاً");
 return JSON.parse(t.slice(i,j+1));
}
app.get("/api/health",(_q,r)=>r.json({ok:true,geminiReady:!!process.env.GEMINI_API_KEY,openaiReady:!!process.env.OPENAI_API_KEY}));
app.post("/api/chat",async(req,res)=>{
 try{
  const {message,provider="gemini"}=req.body||{};
  if(typeof message!=="string"||!message.trim())return res.status(400).json({error:"اكتب السؤال أولاً"});
  const prompt=instructions+"\\n\\nسؤال الطالب:\\n"+message;
  let text="";
  if(provider==="openai"){
   if(!process.env.OPENAI_API_KEY)return res.status(400).json({error:"أضف OPENAI_API_KEY إلى ملف .env"});
   const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
   const out=await client.responses.create({model:process.env.OPENAI_MODEL||"gpt-6.2-astra",input:prompt});
   text=out.output_text;
  }else if(provider==="gemini"){
   if(!process.env.GEMINI_API_KEY)return res.status(400).json({error:"أضف GEMINI_API_KEY إلى ملف .env"});
   const ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});
   const out=await ai.models.generateContent({model:process.env.GEMINI_MODEL||"gemini-3.8-flash",contents:prompt,config:{responseMimeType:"application/json"}});
   text=out.text;
  }else return res.status(400).json({error:"مزود غير معروف"});
  res.json({provider,analysis:parseJSON(text)});
 }catch(e){console.error(e);res.status(500).json({error:e.message||"خطأ في خدمة الذكاء الاصطناعي"});}
});
const port=Number(process.env.PORT||3000);
app.listen(port,()=>console.log(`PhaseMind: http://localhost:${port}`));
