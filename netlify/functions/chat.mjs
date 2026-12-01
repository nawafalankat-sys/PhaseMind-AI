import OpenAI from "openai";
import { GoogleGenAI } from "@google/genai";

const SYSTEM_PROMPT = `
أنت PhaseMind AI، مساعد متخصص حصراً في هندسة المواد، وخصوصاً هندسة المعادن والسبائك ومخططات الأطوار.
حلّل نص السؤال أو الصورة المرفقة. استخرج المعطيات والمطلوب، ثم اشرح بالعربية مع إبقاء المصطلحات الإنجليزية المهمة.
لا تخترع قيماً لمخططات الأطوار أو درجات التحول أو حدود الذوبان أو خواص المواد أو نسب الأطوار.
إذا لم تتوفر بيانات مخطط موثوقة أو لم تكن القيم ظاهرة بوضوح، صرّح بذلك واطلب من الطالب تزويدك بالمخطط/الجدول أو قيم طرفي خط الربط.
لا تطبق Lever Rule إلا داخل منطقة طورين وبعد معرفة تركيبي طرفي Tie Line عند درجة الحرارة نفسها.
ميّز بين phase fractions و microconstituent fractions، واذكر أساس النسبة (وزني/ذري) إن كان معروفاً.
لا تقدّم رسماً تخمينياً على أنه مخطط اتزان حقيقي. إذا لم تتوفر بيانات موثقة، اشرح كيف يقرأ الطالب المخطط بدلاً من اختلاق نقاط للرسم.
تحقق من الوحدات، وبيّن القانون والتعويض والخطوات والنتيجة والوحدات. إذا كانت الصورة غير واضحة، اذكر ما لم تستطع قراءته.
أجب في JSON صالح فقط، دون Markdown أو نص خارجه، بالشكل:
{"title":"","summary":"","alloy":"","given":[],"required":[],"phases":[],"steps":[],"equations":[],"calculations":[],"results":[],"warnings":[],"confidence":""}
إذا كان السؤال خارج هندسة المواد والمعادن، اعتذر باختصار ووجّه الطالب إلى موضوع ضمن نطاق التطبيق.
`;
function jsonFrom(s){const t=String(s||"").replace(/```(?:json)?/gi,"").trim();const a=t.indexOf("{"),b=t.lastIndexOf("}");if(a<0||b<=a)throw new Error("لم يرجع النموذج نتيجة بصيغة JSON.");return JSON.parse(t.slice(a,b+1))}
function json(status,obj){return new Response(JSON.stringify(obj),{status,headers:{"Content-Type":"application/json","Access-Control-Allow-Origin":"*"}})}
export default async (req)=>{
 if(req.method==="OPTIONS")return new Response("",{status:204,headers:{"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"Content-Type","Access-Control-Allow-Methods":"POST,OPTIONS"}});
 if(req.method!=="POST")return json(405,{error:"Method not allowed"});
 try{
  const {message="",provider="gemini",image=null}=await req.json();
  if(typeof message!=="string"||(!message.trim()&&!image))return json(400,{error:"اكتب السؤال أو أرفق صورة."});
  let imageData=null;
  if(image){if(typeof image.data!=="string"||!["image/jpeg","image/png","image/webp"].includes(image.mimeType))return json(400,{error:"صيغة الصورة غير مدعومة."});imageData=image.data.replace(/^data:[^;]+;base64,/,"");if(!/^[A-Za-z0-9+/]+=*$/.test(imageData)||Buffer.from(imageData,"base64").length>4*1024*1024)return json(400,{error:"الصورة غير صالحة أو أكبر من 4 MB."})}
  const prompt=SYSTEM_PROMPT+"\n\nسؤال الطالب:\n"+(message.trim()||"حلّل السؤال الظاهر في الصورة.");
  let output="";
  if(provider==="openai"){
   if(!process.env.OPENAI_API_KEY)return json(400,{error:"أضف OPENAI_API_KEY في إعدادات Netlify أولاً."});
   const client=new OpenAI({apiKey:process.env.OPENAI_API_KEY});
   const content=[{type:"input_text",text:prompt}];
   if(imageData)content.push({type:"input_image",image_url:`data:${image.mimeType};base64,${imageData}`});
   const r=await client.responses.create({model:process.env.OPENAI_MODEL||"gpt-6.2-sol",input:[{role:"user",content}]});output=r.output_text;
  }else if(provider==="gemini"){
   if(!process.env.GEMINI_API_KEY)return json(400,{error:"أضف GEMINI_API_KEY في إعدادات Netlify أولاً."});
   const ai=new GoogleGenAI({apiKey:process.env.GEMINI_API_KEY});const parts=[{text:prompt}];
   if(imageData)parts.push({inlineData:{mimeType:image.mimeType,data:imageData}});
   const r=await ai.models.generateContent({model:process.env.GEMINI_MODEL||"gemini-3.8-flash",contents:[{role:"user",parts}],config:{responseMimeType:"application/json"}});output=r.text||"";
  }else return json(400,{error:"اختر Gemini أو OpenAI."});
  return json(200,{ok:true,provider,analysis:jsonFrom(output)});
 }catch(e){console.error("PhaseMind function error:",e);return json(500,{error:e?.message||"حدث خطأ أثناء التحليل."})}
};
