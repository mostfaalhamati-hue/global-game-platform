
(()=> {
 const $=id=>document.getElementById(id); let rewardToken="";
 const wait=()=>new Promise(resolve=>{const t=setInterval(()=>{if(window.gameAdminToken){clearInterval(t);resolve(window.gameAdminToken)}},300);setTimeout(()=>{clearInterval(t);resolve("")},120000)});
 // Admin script exposes the token after Telegram verification.
 window.addEventListener("game-admin-ready", async e=>{rewardToken=e.detail.token;await load()});
 async function api(path,opts={}){const r=await fetch("/api"+path,{...opts,headers:{"content-type":"application/json","authorization":"Bearer "+rewardToken,...opts.headers}});const j=await r.json();if(!r.ok)throw Error(j.error||"API error");return j}
 function esc(v){return String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
 async function load(){try{const x=await api("/rewards");$("rewards").innerHTML=x.rewards.map(r=>`<div class="item"><b>${esc(r.title)}</b> · ${esc(r.reward_type)} · ${r.amount} · فرصة ${r.probability}<button class="danger" data-del="${r.id}">حذف</button></div>`).join("")||"لا توجد مكافآت";$("rewards").querySelectorAll("[data-del]").forEach(b=>b.onclick=async()=>{if(confirm("حذف المكافأة؟")){await api("/rewards/"+b.dataset.del,{method:"DELETE"});load()}})}catch(e){$("rewards").textContent=e.message}}
 $("addReward").onclick=async()=>{try{await api("/rewards",{method:"POST",body:JSON.stringify({reward_key:$("rewardKey").value,title:$("rewardTitle").value,reward_type:$("rewardType").value,amount:Number($("rewardAmount").value),probability:Number($("rewardProbability").value),trigger_type:$("rewardTrigger").value,image_url:$("rewardImage").value,sound_url:$("rewardSound").value})});await load()}catch(e){$("rewards").textContent=e.message}};
 window.addEventListener("game-admin-ready",()=>load());
})();
