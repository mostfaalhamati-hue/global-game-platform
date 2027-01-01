/* Global Game Platform live data bridge. Read-only public endpoints; no secret keys in browser. */
(()=>{
 const state={ready:false,config:{},assets:[],levels:[],rewards:[],voices:[],leagues:[],catalogue:{items:[],regions:[],payments:[]}};
 const emit=()=>window.dispatchEvent(new CustomEvent('game-platform-data',{detail:state}));
 async function load(){
  try{const [a,b]=await Promise.all([fetch('/api/public/bootstrap',{cache:'no-store'}),fetch('/api/public/catalogue',{cache:'no-store'})]);
   if(!a.ok||!b.ok)throw new Error('تعذر تحميل بيانات اللعبة');
   Object.assign(state,await a.json());state.catalogue=await b.json();state.ready=true;
   if(state.config.game_name)document.title=state.config.game_name;
   const logo=state.config.logo_url;if(logo){let icon=document.querySelector('link[rel="icon"]');if(!icon){icon=document.createElement('link');icon.rel='icon';document.head.append(icon)}icon.href=logo}
   emit();
  }catch(error){console.warn('[GamePlatform] live data unavailable:',error.message);window.dispatchEvent(new CustomEvent('game-platform-data-error',{detail:{message:error.message}}))}
 }
 window.GamePlatform={get data(){return state},refresh:load};
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',load,{once:true});else load();
})();
