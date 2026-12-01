/* Shared helpers, navigation, filters and the home details panel. Needs data.js first. */

const $ = s => document.querySelector(s);
const money = n => "$" + Math.round(n).toLocaleString("en-AU");
const k = n => n>=1e6 ? "$"+(n/1e6).toFixed(n%1e6?1:0)+"m" : "$"+Math.round(n/1000)+"k";
const lumpText = h => (h.about?"About ":"") + (h.lump[0]===h.lump[1] ? money(h.lump[0]) : money(h.lump[0])+" to "+money(h.lump[1]));
const dayText = h => h.day[0]===h.day[1] ? "$"+h.day[0].toFixed(2)+"/day" : "$"+h.day[0].toFixed(2)+" to $"+h.day[1].toFixed(2)+"/day";
const badge = h => `<span class="badge${h.top?" top":""}">${h.id}</span>`;
const esc = s => String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const byId = Object.fromEntries(H.map(h=>[h.id,h]));
const sizeMin = h => h.pts ? Math.min(...h.pts.map(p=>p[1])) : (h.id===15?10.24:30);
const sizeMax = h => h.pts ? Math.max(...h.pts.map(p=>p[1])) : (h.id===15?10.24:30);
const param = n => new URLSearchParams(location.search).get(n);

/* stars */
const starTone = n => n==null ? "a" : n>=4 ? "g" : n===3 ? "a" : "r";
function stars(n, opts={}){
  if(n==null) return `<span class="stars none">${opts.short?"None":"Not rated"}</span>`;
  return `<span class="stars" title="${n} of 5 stars" aria-label="${n} of 5 stars">${"★".repeat(n)}<span class="dim">${"★".repeat(5-n)}</span></span>`;
}

/* navigation */
const PAGES = [
  ["index.html","Home"],["compare.html","Compare homes"],["map.html","Map"],
  ["quality.html","Quality ratings"],["costs.html","Costs"],["visit.html","Visit planner"]
];
function buildNav(){
  const here = document.body.dataset.page;
  const nav = document.createElement("nav"); nav.className="top";
  nav.innerHTML = `<div class="wrap"><a class="brand" href="index.html"><span class="sq"></span>Care options for Dad</a>${
    PAGES.slice(1).map(([f,t])=>`<a href="${f}"${f===here?' class="on" aria-current="page"':""}>${t}</a>`).join("")}</div>`;
  document.body.prepend(nav);
}

/* filters, shared by the Compare and Map pages and kept between them */
const FKEY="care-filters";
const S = Object.assign({maxLump:650000,minSize:20,flags:[],filtersOn:false,sel:null}, (()=>{ try{return JSON.parse(localStorage.getItem(FKEY))||{};}catch(e){return {};} })());
S.flags = new Set(S.flags); S.sel=null;
const saveFilters = () => { try{ localStorage.setItem(FKEY, JSON.stringify({maxLump:S.maxLump,minSize:S.minSize,flags:[...S.flags],filtersOn:S.filtersOn})); }catch(e){} };
let USE_FILTERS = false;
function passes(h){
  if(!USE_FILTERS || !S.filtersOn) return true;
  if(h.lump[0] > S.maxLump) return false;
  if(sizeMax(h) < S.minSize) return false;
  if(S.flags.has("top") && !h.top) return false;
  if(S.flags.has("therapy") && !h.therapy) return false;
  if(S.flags.has("ensuite") && h.ens[0]!=="g") return false;
  if(S.flags.has("low") && !h.low) return false;
  if(S.flags.has("stars") && !(h.q.overall>=4)) return false;
  return true;
}
const listeners = [];
const refresh = () => listeners.forEach(f=>f());
const hoverHooks = [];
const hover = (id,on) => hoverHooks.forEach(f=>f(id,on));

function filterWidget(el){
  USE_FILTERS = true;
  el.innerHTML = `
  <div class="filters">
    <div><label class="rng" for="fMaxLump">Lump sum up to <output id="oMaxLump"></output></label>
      <input type="range" id="fMaxLump" min="400000" max="1000000" step="10000"></div>
    <div><label class="rng" for="fMinSize">Room size at least <output id="oMinSize"></output></label>
      <input type="range" id="fMinSize" min="10" max="30" step="0.5"></div>
    <div><label class="rng">Must have</label>
      <div class="chips" id="fChips">
        <button class="chip" data-k="top">Top picks only</button>
        <button class="chip" data-k="stars">4 or 5 government stars</button>
        <button class="chip" data-k="therapy">Therapy on site</button>
        <button class="chip" data-k="ensuite">Own ensuite in every room</button>
        <button class="chip" data-k="low">Low-floor tram or train nearby</button>
      </div></div>
    <div class="count"><span id="fCount"></span><button class="link" id="fReset">Show all homes</button></div>
  </div>`;
  const ml=$("#fMaxLump"), ms=$("#fMinSize");
  ml.value=S.maxLump; ms.value=S.minSize;
  document.querySelectorAll("#fChips .chip").forEach(c=>{ c.classList.toggle("on",S.flags.has(c.dataset.k)); c.setAttribute("aria-pressed",S.flags.has(c.dataset.k)); });
  const upd=()=>{ $("#oMaxLump").textContent=money(S.maxLump); $("#oMinSize").textContent=S.minSize+" m²";
    const n=H.filter(passes).length;
    $("#fCount").textContent = S.filtersOn ? `${n} of 18 homes match these filters` : "Showing all 18 homes. Move a slider or tap a button to filter.";
    $("#fReset").style.visibility = S.filtersOn ? "visible":"hidden"; saveFilters(); };
  ml.oninput=()=>{S.maxLump=+ml.value;S.filtersOn=true;upd();refresh();};
  ms.oninput=()=>{S.minSize=+ms.value;S.filtersOn=true;upd();refresh();};
  document.querySelectorAll("#fChips .chip").forEach(c=>c.onclick=()=>{
    const on=!S.flags.has(c.dataset.k); on?S.flags.add(c.dataset.k):S.flags.delete(c.dataset.k);
    c.classList.toggle("on",on); c.setAttribute("aria-pressed",on); S.filtersOn=true; upd(); refresh(); });
  $("#fReset").onclick=()=>{ S.filtersOn=false; S.flags.clear(); S.maxLump=650000; S.minSize=20; ml.value=S.maxLump; ms.value=S.minSize;
    document.querySelectorAll("#fChips .chip").forEach(c=>{c.classList.remove("on");c.setAttribute("aria-pressed",false);}); upd(); refresh(); };
  upd();
}

/* numbered legend list */
function legend(el, list){
  el.innerHTML = list.map(h=>`<li data-id="${h.id}" tabindex="0">${badge(h)}<span>${esc(h.name)}</span></li>`).join("");
  el.querySelectorAll("li").forEach(li=>{
    const id=+li.dataset.id;
    li.onclick=()=>select(id); li.onkeydown=e=>{ if(e.key==="Enter") select(id); };
    li.onmouseenter=()=>hover(id,true); li.onmouseleave=()=>hover(id,false);
  });
  listeners.push(()=>el.querySelectorAll("li").forEach(li=>{
    const h=byId[+li.dataset.id]; li.classList.toggle("off",!passes(h)); li.classList.toggle("sel",S.sel===h.id); }));
}

/* details panel */
function buildDrawer(){
  document.body.insertAdjacentHTML("beforeend",`<div id="scrim"></div><aside id="drawer" aria-hidden="true"><button class="close" aria-label="Close">&times;</button><div id="dBody"></div></aside>`);
  $("#scrim").onclick=closeDrawer; document.querySelector("#drawer .close").onclick=closeDrawer;
  document.addEventListener("keydown",e=>{ if(e.key==="Escape") closeDrawer(); });
}
function closeDrawer(){ $("#drawer").classList.remove("open"); $("#scrim").classList.remove("open"); $("#drawer").setAttribute("aria-hidden","true"); }
function select(id){
  S.sel=id; refresh();
  const h=byId[id], q=h.q;
  const tone = t => ({g:"t-g",a:"t-a",r:"t-r"})[t[0]];
  const pill = t => `<span class="${tone(t)} pill">${esc(t[1])}</span>`;
  const f=(k,v)=>`<div class="k">${k}</div><div>${v}</div>`;
  $("#dBody").innerHTML = `
    <div class="eyebrow">${badge(h)} ${esc(G[h.g])}</div>
    <h3><a href="${h.url}" target="_blank" rel="noopener">${esc(h.name)}</a></h3>
    <div class="muted small">${esc(h.addr)}, about ${h.km} km from the CBD &middot; <a href="tel:${h.phone.replace(/\s/g,"")}">${h.phone}</a></div>
    <div class="facts">
      ${f("Government rating",stars(q.overall)+` <a class="small" href="quality.html?home=${h.id}">Details</a>`)}
      ${f("Rooms",esc(h.rooms))}
      ${f("Lump sum",lumpText(h))}
      ${f("Daily payment",dayText(h))}
      ${f("Turning space",pill(h.turn))}
      ${f("Own ensuite",pill(h.ens))}
      ${f("Own bedroom",pill(h.bed))}
      ${f("Mobility support",pill(h.mob))}
      ${f("Getting around",esc(h.go))}
      ${f("Verdict",pill(h.verdict))}
    </div>
    ${h.why?`<div class="callout"><p>${esc(h.why)}</p></div>`:""}
    ${h.notes?`<p style="font-size:14px">${esc(h.notes)}</p>`:""}
    <p style="font-size:14px"><b>Quality:</b> ${esc(q.note)}</p>
    <div class="row-btns" style="margin-top:14px">
      <a class="btn" href="${h.url}" target="_blank" rel="noopener">Visit website</a>
      <a class="btn ghost" href="map.html?home=${h.id}">Show on map</a>
      <a class="btn ghost" href="costs.html?home=${h.id}">Work out costs</a>
      <a class="btn ghost" href="visit.html?home=${h.id}">Visit checklist</a>
    </div>`;
  $("#drawer").classList.add("open"); $("#scrim").classList.add("open"); $("#drawer").setAttribute("aria-hidden","false");
  document.querySelector("#drawer .close").focus();
}

/* page title block */
function titleBlock(title, sub){
  return `<header class="hero"><div class="eyebrow"><span class="sq"></span>Shortlist, December 2026</div><h1>${title}</h1>${sub?`<p class="sub">${sub}</p>`:""}</header>`;
}

/* tooltip positioning inside a chart box */
function placeTip(tip, box, e){
  const r=box.getBoundingClientRect(); let lx=e.clientX-r.left+14, ly=e.clientY-r.top+14;
  if(lx>r.width-270) lx-=290; tip.style.left=lx+"px"; tip.style.top=ly+"px";
}

buildNav(); buildDrawer();
