import express from "express";
import compression from "compression";
import crypto from "node:crypto";
import { readFile } from "node:fs/promises";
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
function auth(req,res,next){if(req.method==="GET"&&/^\/public\/(voice-lines|bootstrap|catalogue|assets)$/.test(req.path))return next();if(req.method==="POST"&&req.path==="/player/session")return next();
 if((req.method==="GET"&&["/player/wallet","/player/inventory"].includes(req.path))||(req.method==="POST"&&req.path==="/player/purchase"))return next();
 try{const p=readSignedToken(req.headers.authorization);if(p.role!=="admin"||p.exp<Date.now()/1000)throw 0;req.admin=p;next()}catch{return res.status(401).json({error:"يلزم تسجيل دخول إداري صالح"})}}
function readSignedToken(header){const token=String(header||"").replace(/^Bearer /,"");const [body,sig]=token.split(".");if(!body||!sig)throw new Error("bad token");const expected=crypto.createHmac("sha256",process.env.APP_SIGNING_SECRET).update(body).digest("hex");const a=Buffer.from(sig),b=Buffer.from(expected);if(a.length!==b.length||!crypto.timingSafeEqual(a,b))throw new Error("bad signature");return JSON.parse(Buffer.from(body,"base64url").toString())}
function playerAuth(req,res,next){try{const p=readSignedToken(req.headers.authorization);if(p.role!=="player"||!p.telegram_id||p.exp<Date.now()/1000)throw 0;req.player={telegram_id:Number(p.telegram_id)};next()}catch{return res.status(401).json({error:"انتهت جلسة اللاعب؛ افتح اللعبة من Telegram مجدداً"})}}
app.post("/api/auth/telegram",(req,res)=>{const u=verify(req.body.initData);if(!u?.id)return res.status(401).json({error:"بيانات Telegram غير صالحة"});if(!admins.includes(String(u.id)))return res.status(403).json({error:"غير مصرح لك بالإدارة"});res.json({token:sign({role:"admin",id:u.id,first_name:u.first_name||"",exp:Date.now()/1000+3600}),user:u})});
app.use("/api",auth);
async function list(table,order){const q=await db.from(table).select("*").order(order||"created_at",{ascending:true});if(q.error)throw q.error;return q.data}
async function insert(table,b){const q=await db.from(table).insert(b).select().single();if(q.error)throw q.error;return q.data}
async function del(table,id){const q=await db.from(table).delete().eq("id",id);if(q.error)throw q.error}
const wrap=fn=>(req,res)=>Promise.resolve(fn(req,res)).catch(e=>res.status(400).json({error:e.message}));
app.get("/api/config",wrap(async(req,res)=>{const q=await db.from("game_config").select("*").limit(1).maybeSingle();if(q.error)throw q.error;res.json({config:q.data||{}})}));
app.put("/api/config",wrap(async(req,res)=>{const q=await db.from("game_config").select("id").limit(1).maybeSingle();if(q.error)throw q.error;const w=q.data?db.from("game_config").update({...req.body,updated_at:new Date().toISOString()}).eq("id",q.data.id):db.from("game_config").insert(req.body);const x=await w.select().single();if(x.error)throw x.error;res.json({config:x.data})}));
// Owner overview endpoints: protected by the verified Telegram admin session.
app.get("/api/overview",wrap(async(req,res)=>{
 const [players,wallets,rooms,ledger,levels,assets,rewards,voices,leagues]=await Promise.all([
  db.from("game_players").select("telegram_id,username,first_name,coins,xp,created_at,updated_at",{count:"exact"}).order("updated_at",{ascending:false}).limit(500),
  db.from("game_wallets").select("telegram_id,currency_code,balance,updated_at").order("updated_at",{ascending:false}).limit(500),
  db.from("game_rooms").select("id,title,room_code,voice_provider,livekit_room,is_active,created_at").order("created_at",{ascending:false}).limit(200),
  db.from("game_ledger").select("id,telegram_id,transaction_type,amount,currency_code,reference,created_at").order("created_at",{ascending:false}).limit(200),
  db.from("game_levels").select("id",{count:"exact",head:true}),db.from("game_assets").select("id",{count:"exact",head:true}),
  db.from("game_rewards").select("id",{count:"exact",head:true}),db.from("game_voice_lines").select("id",{count:"exact",head:true}),db.from("game_leagues").select("id",{count:"exact",head:true})
 ]);
 for(const x of [players,wallets,rooms,ledger,levels,assets,rewards,voices,leagues])if(x.error)throw x.error;
 res.json({counts:{players:players.count||0,levels:levels.count||0,assets:assets.count||0,rewards:rewards.count||0,voices:voices.count||0,leagues:leagues.count||0,rooms:rooms.data.length},players:players.data,wallets:wallets.data,rooms:rooms.data,ledger:ledger.data});
}));
app.post("/api/rooms",wrap(async(req,res)=>{const b=req.body||{};if(!b.title||!b.room_code) return res.status(400).json({error:"اسم الغرفة ورمزها مطلوبان"});const x=await db.from("game_rooms").insert({title:String(b.title).slice(0,100),room_code:String(b.room_code).slice(0,40),voice_provider:"livekit",livekit_room:String(b.livekit_room||b.room_code).slice(0,100),is_active:b.is_active!==false}).select().single();if(x.error)throw x.error;res.json({room:x.data})}));
app.delete("/api/rooms/:id",wrap(async(req,res)=>{const x=await db.from("game_rooms").delete().eq("id",req.params.id);if(x.error)throw x.error;res.json({ok:true})}));
// Secure media upload: store bytes, then register metadata so the file appears in Admin.
app.put("/api/media/upload/:filename",express.raw({type:["image/*","audio/*","video/*"],limit:"20mb"}),wrap(async(req,res)=>{
 const type=req.headers["content-type"]||"application/octet-stream";
 if(!/^(image|audio|video)\//.test(type))return res.status(415).json({error:"نوع الملف غير مدعوم؛ اختر صورة أو صوتًا أو فيديو"});
 if(!req.body?.length)return res.status(400).json({error:"الملف فارغ"});
 const kind=String(req.query.kind||"asset");
 if(!["asset","voice"].includes(kind))return res.status(400).json({error:"نوع التسجيل غير صحيح"});
 if(kind==="voice"&&!type.startsWith("audio/"))return res.status(415).json({error:"الهتاف يجب أن يكون ملفًا صوتيًا"});
 const bucket=process.env.SUPABASE_STORAGE_BUCKET||"game-media";
 const safe=String(req.params.filename).replace(/[^a-zA-Z0-9._-]/g,"_").slice(-100)||"media";
 const path=`admin/${Date.now()}-${crypto.randomBytes(4).toString("hex")}-${safe}`;
 const r=await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${path}`,{method:"POST",headers:{apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`,"Content-Type":type,"x-upsert":"false"},body:req.body});
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.message||j.error||"فشل رفع الملف إلى Supabase Storage؛ تحقق من اسم Bucket game-media");
 const url=`${process.env.SUPABASE_URL}/storage/v1/object/public/${bucket}/${path}`;
 try {
  if(kind==="voice"){
   const title=String(req.query.title||safe).slice(0,160),phrase=String(req.query.phrase||"").slice(0,500);
   const voice=await insert("game_voice_lines",{title,phrase,audio_url:url,country_code:String(req.query.country_code||"global").slice(0,12),country_name:String(req.query.country_name||"عام").slice(0,80),region_name:String(req.query.region_name||"").slice(0,80),dialect:String(req.query.dialect||"").slice(0,80),trigger_type:["victory","hype","start","leader","league","loss","reward","general"].includes(String(req.query.trigger_type))?String(req.query.trigger_type):"general",is_active:true});
   return res.json({ok:true,kind,path,url,bucket,voice});
  }
  const assetKey=String(req.query.asset_key||`${safe.replace(/\.[^.]+$/i,"")}_${Date.now()}`).toLowerCase().replace(/[^a-z0-9_-]/g,"_").slice(0,100)||`media_${Date.now()}`;
  const assetType=type.startsWith("image/")?"image":type.startsWith("audio/")?"audio":type.startsWith("video/")?"video":"other";
  const saved=await db.from("game_assets").upsert({asset_key:assetKey,asset_type:assetType,url,updated_at:new Date().toISOString()},{onConflict:"asset_key"}).select().single();
  if(saved.error)throw saved.error;
  return res.json({ok:true,kind,path,url,bucket,asset:saved.data});
 } catch(e) {
  // Compensate: remove the just-uploaded object if metadata registration fails.
  await fetch(`${process.env.SUPABASE_URL}/storage/v1/object/${bucket}/${path}`,{method:"DELETE",headers:{apikey:process.env.SUPABASE_SERVICE_ROLE_KEY,Authorization:`Bearer ${process.env.SUPABASE_SERVICE_ROLE_KEY}`} }).catch(()=>{});
  throw e;
 }
}));
// Public game bootstrap: the browser receives only active, non-secret gameplay settings.
app.get("/api/public/bootstrap",wrap(async(req,res)=>{
 const [cfg,assets,levels,rewards,voices,leagues]=await Promise.all([
  db.from("game_config").select("game_name,description,logo_url,sound_enabled").limit(1).maybeSingle(),
  db.from("game_assets").select("asset_key,asset_type,url").order("asset_key").limit(500),
  db.from("game_levels").select("stage_no,name,boss,image_url,reward").order("stage_no").limit(500),
  db.from("game_rewards").select("reward_key,title,reward_type,amount,probability,trigger_type,image_url,sound_url").eq("is_active",true).limit(200),
  db.from("game_voice_lines").select("title,phrase,audio_url,country_code,country_name,region_name,dialect,trigger_type").eq("is_active",true).limit(100),
  db.from("game_leagues").select("name,description,scope,country_code,region_name,starts_at,ends_at,status,prize_description").in("status",["scheduled","live"]).limit(100)
 ]);
 for(const x of [cfg,assets,levels,rewards,voices,leagues])if(x.error)throw x.error;
 res.setHeader("Cache-Control","public, max-age=30, stale-while-revalidate=120");
 res.json({config:cfg.data||{},assets:assets.data,levels:levels.data,rewards:rewards.data,voices:voices.data,leagues:leagues.data});
}));
// Telegram-backed player registration. Only verified Telegram identity is accepted.
app.post("/api/player/session",wrap(async(req,res)=>{
 const u=verify(req.body?.initData);if(!u?.id)return res.status(401).json({error:"بيانات Telegram غير صالحة أو منتهية"});
 const row={telegram_id:u.id,username:u.username||null,first_name:String(u.first_name||"لاعب").slice(0,100),updated_at:new Date().toISOString()};
 const saved=await db.from("game_players").upsert(row,{onConflict:"telegram_id"}).select("telegram_id,username,first_name,coins,xp,created_at,updated_at").single();
 if(saved.error)throw saved.error;const token=sign({role:"player",telegram_id:u.id,exp:Date.now()/1000+7*86400});
 res.json({player:saved.data,token});
}));
// Player wallet and inventory are read through a short-lived, signed player session.
app.get("/api/player/wallet",playerAuth,wrap(async(req,res)=>{
 const id=req.player.telegram_id;
 const [wallet,ledger]=await Promise.all([
  db.from("game_wallets").select("telegram_id,currency_code,balance,updated_at").eq("telegram_id",id).maybeSingle(),
  db.from("game_ledger").select("id,transaction_type,amount,currency_code,reference,metadata,created_at").eq("telegram_id",id).order("created_at",{ascending:false}).limit(30)
 ]);
 for(const x of [wallet,ledger])if(x.error)throw x.error;
 res.json({wallet:wallet.data||{telegram_id:id,currency_code:"GAME",balance:0},transactions:ledger.data});
}));
app.get("/api/player/inventory",playerAuth,wrap(async(req,res)=>{
 const x=await db.from("game_player_inventory").select("item_key,quantity,acquired_at,updated_at").eq("telegram_id",req.player.telegram_id).order("updated_at",{ascending:false});
 if(x.error)throw x.error;res.json({inventory:x.data});
}));
app.post("/api/player/purchase",playerAuth,wrap(async(req,res)=>{
 const itemKey=String(req.body?.item_key||"").trim().slice(0,100);
 const idempotencyKey=String(req.body?.idempotency_key||"").trim().slice(0,120);
 if(!itemKey||!idempotencyKey)return res.status(400).json({error:"العنصر ومفتاح العملية مطلوبان"});
 if(!/^[a-zA-Z0-9._:-]{8,120}$/.test(idempotencyKey))return res.status(400).json({error:"مفتاح العملية غير صالح"});
 const result=await db.rpc("game_purchase_item",{p_telegram_id:req.player.telegram_id,p_item_key:itemKey,p_idempotency_key:idempotencyKey});
 if(result.error)throw result.error;
 if(result.data?.error)return res.status(result.data.error==="insufficient_funds"?409:400).json({error:result.data.error==="insufficient_funds"?"رصيدك لا يكفي لشراء هذا العنصر":"تعذر تنفيذ عملية الشراء",code:result.data.error});
 res.json({purchase:result.data});
}));
// Admin-managed catalogue tables. The allowlist prevents arbitrary table access.
const managedTables={items:"game_catalog_items",regions:"game_regions",payments:"game_payment_methods"};
for(const [route,table] of Object.entries(managedTables)){
 app.get("/api/"+route,wrap(async(req,res)=>{const x=await db.from(table).select("*").order("sort_order",{ascending:true});if(x.error)throw x.error;res.json({[route]:x.data})}));
 app.post("/api/"+route,wrap(async(req,res)=>{const b=req.body||{};const allowed={items:["item_key","title","category","description","image_url","price","currency_code","is_active","sort_order","metadata"],regions:["country_code","country_name","region_name","is_active","sort_order"],payments:["method_key","title","instructions","account_label","account_value","is_active","sort_order"]}[route];const clean={};for(const k of allowed)if(b[k]!==undefined)clean[k]=b[k];if(route==="items"&&(!clean.item_key||!clean.title))return res.status(400).json({error:"مفتاح العنصر واسمه مطلوبان"});if(route==="regions"&&(!clean.country_code||!clean.country_name||!clean.region_name))return res.status(400).json({error:"بيانات الدولة والمنطقة مطلوبة"});if(route==="payments"&&(!clean.method_key||!clean.title))return res.status(400).json({error:"رمز وسيلة الدفع واسمها مطلوبان"});const x=await db.from(table).insert(clean).select().single();if(x.error)throw x.error;res.json({item:x.data})}));
 app.put("/api/"+route+"/:id",wrap(async(req,res)=>{const b=req.body||{};const allowed={items:["title","category","description","image_url","price","currency_code","is_active","sort_order","metadata"],regions:["country_code","country_name","region_name","is_active","sort_order"],payments:["title","instructions","account_label","account_value","is_active","sort_order"]}[route];const clean={};for(const k of allowed)if(b[k]!==undefined)clean[k]=b[k];const x=await db.from(table).update(clean).eq("id",req.params.id).select().single();if(x.error)throw x.error;res.json({item:x.data})}));
 app.delete("/api/"+route+"/:id",wrap(async(req,res)=>{const x=await db.from(table).delete().eq("id",req.params.id);if(x.error)throw x.error;res.json({ok:true})}));
}
app.get("/api/public/catalogue",wrap(async(req,res)=>{const [items,regions,payments]=await Promise.all([db.from("game_catalog_items").select("item_key,title,category,description,image_url,price,currency_code,metadata").eq("is_active",true).order("sort_order").limit(500),db.from("game_regions").select("country_code,country_name,region_name").eq("is_active",true).order("sort_order").limit(500),db.from("game_payment_methods").select("method_key,title,instructions,account_label,account_value").eq("is_active",true).order("sort_order").limit(100)]);for(const x of [items,regions,payments])if(x.error)throw x.error;res.setHeader("Cache-Control","public, max-age=30");res.json({items:items.data,regions:regions.data,payments:payments.data})}));

// Public game catalogue: read-only and limited to approved asset fields.
app.get("/api/public/assets",wrap(async(req,res)=>{
 const x=await db.from("game_assets").select("asset_key,asset_type,url,updated_at").order("asset_key").limit(300);
 if(x.error)throw x.error;res.setHeader("Cache-Control","public, max-age=60, stale-while-revalidate=300");res.json({assets:x.data});
}));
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
// Inject the live-data bridge at response time so the large bundled game artifact stays untouched.
app.get(["/game","/game/","/game/index.html"],wrap(async(req,res)=>{
 const file=new URL("../public/game/index.html",import.meta.url);
 let html=await readFile(file,"utf8");
 if(!html.includes('/game/platform-bridge.js'))html=html.replace('<script src="/game/sound-enhancer.js"></script>','<script src="/game/platform-bridge.js"></script>\n<script src="/game/sound-enhancer.js"></script>');
 res.setHeader("Cache-Control","no-cache");res.type("html").send(html);
}));
app.use(express.static(new URL("../public",import.meta.url).pathname,{etag:true,maxAge:"1d",setHeaders(res,file){if(file.endsWith(".html"))res.setHeader("Cache-Control","no-cache");}}));
app.get(/.*/,(req,res)=>res.sendFile(new URL("../public/index.html",import.meta.url).pathname));
app.listen(process.env.PORT||10000,"0.0.0.0",()=>console.log("Game service running"));
