(()=>{
 const $=id=>document.getElementById(id);let token="";
 const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const api=async(path,opts={})=>{const r=await fetch("/api"+path,{...opts,headers:{...(opts.headers||{}),authorization:"Bearer "+token,...(opts.body instanceof Blob?{}:{"content-type":"application/json"})}});const j=await r.json().catch(()=>({}));if(!r.ok)throw Error(j.error||"تعذر تنفيذ الطلب");return j};
 async function load(){if(!token)return;try{const x=await api("/overview");$('overviewCounts').innerHTML=Object.entries(x.counts).map(([k,v])=>`<div class="item"><b>${({players:"اللاعبون",levels:"المراحل",assets:"الوسائط",rewards:"المكافآت",voices:"الهتافات",leagues:"الدوريات",rooms:"الغرف"})[k]||k}</b><div style="font-size:25px">${v}</div></div>`).join("");
 $('ownerPlayers').innerHTML=x.players.map(p=>`<div class="item"><b>${esc(p.first_name||"لا اسم")}</b> · @${esc(p.username||"—")} · ID: ${esc(p.telegram_id)} · XP: ${p.xp} · Coins: ${p.coins}</div>`).join("")||"لا يوجد لاعبون مسجلون";
 $('ownerWallets').innerHTML=x.wallets.map(w=>`<div class="item">${esc(w.telegram_id)} · ${esc(w.balance)} ${esc(w.currency_code)}</div>`).join("")||"لا توجد محافظ";
 $('ownerLedger').innerHTML=x.ledger.map(t=>`<div class="item">${esc(t.telegram_id)} · ${esc(t.transaction_type)} · ${esc(t.amount)} ${esc(t.currency_code)} · ${esc(t.created_at)}</div>`).join("")||"لا توجد حركات مالية";
 $('ownerRooms').innerHTML=x.rooms.map(r=>`<div class="item"><b>${esc(r.title)}</b> · ${esc(r.room_code)} · ${r.is_active?"نشطة":"متوقفة"}<button class="danger" data-room="${esc(r.id)}">حذف سجل الغرفة</button></div>`).join("")||"لا توجد غرف";
 $('ownerRooms').querySelectorAll('[data-room]').forEach(b=>b.onclick=async()=>{if(confirm("حذف سجل الغرفة؟")){await api('/rooms/'+b.dataset.room,{method:'DELETE'});await load()}});
 }catch(e){$('overviewCounts').textContent=e.message}}
 window.addEventListener('game-admin-ready',e=>{token=e.detail.token;load()});
 $('refreshOverview')?.addEventListener('click',load);
 $('addRoom')?.addEventListener('click',async()=>{try{await api('/rooms',{method:'POST',body:JSON.stringify({title:$('roomTitle').value,room_code:$('roomCode').value})});await load()}catch(e){$('ownerRooms').textContent=e.message}});
 const kind=$('mediaKind');
 kind?.addEventListener('change',()=>{$('assetUploadFields').hidden=kind.value==='voice';$('voiceUploadFields').hidden=kind.value!=='voice';});
 $('uploadMedia')?.addEventListener('click',async()=>{const out=$('mediaResult');try{const f=$('mediaFile').files[0];if(!f)throw Error('اختر ملفًا أولًا');if(f.size>20*1024*1024)throw Error('الحد الأقصى 20 ميجابايت');const mode=kind?.value||'asset';if(mode==='voice'&&!f.type.startsWith('audio/'))throw Error('اختر ملفًا صوتيًا للهتاف');const q=new URLSearchParams({kind:mode});if(mode==='asset'){if($('mediaAssetKey').value.trim())q.set('asset_key',$('mediaAssetKey').value.trim())}else{q.set('title',$('mediaVoiceTitle').value.trim()||f.name);q.set('phrase',$('mediaVoicePhrase').value.trim());q.set('country_code',$('mediaVoiceCountry').value.trim()||'global');q.set('country_name',$('mediaVoiceCountryName').value.trim()||'عام');q.set('region_name',$('mediaVoiceRegion').value.trim());q.set('dialect',$('mediaVoiceDialect').value.trim());q.set('trigger_type',$('mediaVoiceTrigger').value)}out.textContent='جارٍ رفع الملف وتسجيل بياناته…';const r=await api('/media/upload/'+encodeURIComponent(f.name)+'?'+q.toString(),{method:'PUT',headers:{'content-type':f.type},body:f});out.innerHTML=`<b>تم الرفع والحفظ بنجاح.</b><br><a target="_blank" rel="noopener" href="${esc(r.url)}">معاينة الملف</a><br><input readonly value="${esc(r.url)}">`;await load()}catch(e){out.textContent=e.message}});

})();
