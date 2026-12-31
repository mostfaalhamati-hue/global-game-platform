import express from "express";
import compression from "compression";
import crypto from "node:crypto";
import { createClient } from "@supabase/supabase-js";
const app=express();app.disable("x-powered-by");app.use(compression());app.use((req,res,next)=>{res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Referrer-Policy","strict-origin-when-cross-origin");res.setHeader("X-Frame-Options","SAMEORIGIN");next()});app.use(express.json({limit:"1mb"}));
const requiredEnv=["SUPABASE_URL","SUPABASE_SERVICE_ROLE_KEY","TELEGRAM_BOT_TOKEN","APP_SIGNING_SECRET"];
const missingEnv=requiredEnv.filter(k=>!process.env[k]);
if(missingEnv.length){console.error("Missing required environment variables:",missingEnv.join(", "));process.exit(1)}
const db=createClient(process.env.SUPABASE_URL,process.env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false}});
app.get("/healthz",(req,res)=>res.status(200).json({ok:true,service:"game-platform"}));
const admins=(process.env.ADMIN_TELEGRAM_IDS||"").split(",").map(x=>x.trim()).filter(Boolean);
function verify(initData){const p=new URLSearchParams(initData||"");const hash=p.get("hash");if(!hash)return null;p.delete("hash");const data=[...p.entries()].sort(([a],[b])=>a.localeCompare(b)).map(([k,v])=>`${k}=${v}`).join("\n");const secret=crypto.createHmac("sha256","WebAppData").update(process.env.TELEGRAM_BOT_TOKEN).digest();const expected=crypto.createHmac("sha256",secret).update(data).digest("hex");const a=Buffer.from(hash,"hex"),b=Buffer.from(expected,"hex");if(a.length!==b.length||!crypto.timingSafeEqual(a,b))return null;const age=Date.now()/1000-Number(p.get("auth_date")||0);if(age<0||age>86400)return null;try{return JSON.parse(p.get("user")||"{}")}catch{return null}}
function sign(payload){const body=Buffer.from(JSON.stringify(payload)).toString("base64url");return body+"."+crypto.createHmac("sha256",process.env.APP_SIGNING_SECRET).update(body).digest("hex")}
function auth(req,res,next){if(req.method==="GET"&&req.path==="/public/voice-lines")return next();try{const [body,sig]=(req.headers.authorization||"").replace(/^Bearer /,"").split(".");const exp=crypto.createHmac("sha256",process.env.APP_SIGNING_SECRET).update(body).digest("hex");if(!body||!sig||!crypto.timingSafeEqual(Buffer.from(sig),Buffer.from(exp)))throw 0;const p=JSON.parse(Buffer.from(body,"base64url").toString());if(p.exp<Date.now()/1000)throw 0;req.admin=p;next()}catch{return res.status(401).json({error:"يلزم تسجيل دخول إداري صالح"})}}
app.post("/api/auth/telegram",(req,res)=>{const u=verify(req.body.initData);if(!u?.id)return res.status(401).json({error:"بيانات Telegram غير صالحة"});if(!admins.includes(String(u.id)))return res.status(403).json({error:"غير مصرح لك بالإدارة"});res.json({token:sign({id:u.id,first_name:u.first_name||"",exp:Date.now()/1000+3600}),user:u})});
app.use("/api",auth);
async function list(table,order){const q=await db.from(table).select("*").order(order||"created_at",{ascending:true});if(q.error)throw q.error;return q.data}
async function insert(table,b){const q=await db.from(table).insert(b).select().single();if(q.error)throw q.error;return q.data}
async function del(table,id){const q=await db.from(table).delete().eq("id",id);if(q.error)throw q.error}
const wrap=fn=>(req,res)=>Promise.resolve(fn(req,res)).catch(e=>res.status(400).json({error:e.message}));
app.get("/api/config",wrap(async(req,res)=>{const q=await db.from("game_config").select("*").limit(1).maybeSingle();if(q.error)throw q.error;res.json({config:q.data||{}})}));
app.put("/api/config",wrap(async(req,res)=>{const q=await db.from("game_config").select("id").limit(1).maybeSingle();if(q.error)throw q.error;const w=q.data?db.from("game_config").update({...req.body,updated_at:new Date().toISOString()}).eq("id",q.data.id):db.from("game_config").insert(req.body);const x=await w.select().single();if(x.error)throw x.error;res.json({config:x.data})}));
for(const [route,table,order] of [["levels","game_levels","stage_no"],["assets","game_assets","asset_key"],["rewards","game_rewards","created_at"],["voices","game_voice_lines","created_at"],["leagues","game_leagues","created_at"]]){
 app.get("/api/"+route,wrap(async(req,res)=>res.json({[route]:await list(table,order)})));
 app.post("/api/"+route,wrap(async(req,res)=>res.json({item:await insert(table,req.body)})));
 app.delete("/api/"+route+"/:id",wrap(async(req,res)=>{await del(table,req.params.id);res.json({ok:true})}));
}
// Public, read-only voice catalogue. Only active, narrowly filtered rows are exposed.
app.get("/api/public/voice-lines",wrap(async(req,res)=>{
 let q=db.from("game_voice_lines").select("id,title,phrase,audio_url,country_code,country_name,region_name,dialect,trigger_type").eq("is_active",true).limit(40);
 if(req.query.country)q=q.eq("country_code",String(req.query.country).slice(0,12));
 if(req.query.region)q=q.eq("region_name",String(req.query.region).slice(0,80));
 if(req.query.trigger)q=q.eq("trigger_type",String(req.query.trigger).slice(0,20));
 const x=await q; if(x.error)throw x.error;res.json({voices:x.data});
}));
app.use(express.static(new URL("../public",import.meta.url).pathname,{etag:true,maxAge:"1d",setHeaders(res,file){if(file.endsWith(".html"))res.setHeader("Cache-Control","no-cache");}}));
app.get(/.*/,(req,res)=>res.sendFile(new URL("../public/index.html",import.meta.url).pathname));
app.listen(process.env.PORT||10000,"0.0.0.0",()=>console.log("Game service running"));
