"use strict";
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("zh-CN");
const beijingDay = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
let range = 7;

function summarize(items) {
  const groups = new Map();
  let previous = null;
  for (const item of items) {
    if (!item || typeof item.time !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(item.time) ||
        !Number.isSafeInteger(item.views) || item.views < 0 || !Number.isFinite(Date.parse(item.time))) continue;
    const day = new Date(Date.parse(item.time) + 8 * 3600000).toISOString().slice(0,10);
    if (!groups.has(day)) groups.set(day, {day, growth:0, total:0});
    const group = groups.get(day);
    // Both counters started at zero on the launch date.
    if (previous === null && day === "2026-12-22") group.growth += item.views;
    if (previous !== null && item.views >= previous) group.growth += item.views - previous;
    group.total = item.views;
    previous = item.views;
  }
  return [...groups.values()].sort((a,b) => a.day.localeCompare(b.day));
}
function svgNode(tag, attrs, text) {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) el.setAttribute(key, value);
  if (text !== undefined) el.textContent = text;
  return el;
}
const sites = [
  ["英文晶胞站","diamond-unit-cell-interactive","diamond_en_analytics_20261222_a810"],
  ["滴定站","chemistry-3d-library","chemistry_3d_library_6a75fc41"]
];
const valid = n => Number.isSafeInteger(n) && n >= 0;
const show = n => valid(n) ? fmt(n) : "—";
const sum = (a,b) => valid(a) && valid(b) ? a+b : null;
let rows = [], busy = false;
async function json(url) {
  const response = await fetch(url+"?t="+Date.now(), {cache:"no-store",signal:AbortSignal.timeout(12000)});
  if (!response.ok) throw Error(response.status);
  return response.json();
}
const earlyTotals=[];
async function readSite([name,repo,key],index) {
  const [history,live] = await Promise.allSettled([
    json("https://raw.githubusercontent.com/guohuiyan56-bot/"+repo+"/analytics-data/history.json"),
    json("https://countapi.mileshilliard.com/api/v1/get/"+key).then(data=>{
      if(!cached && valid(data.value)){
        earlyTotals[index]=data.value;
        $("n"+(index+1)).textContent=show(data.value);
        $("n0").textContent=show(sum(...earlyTotals));
      }
      return data;
    })
  ]);
  const records = Array.isArray(history.value) ? history.value.filter(r=>r && valid(r.views) && typeof r.time==="string" && Number.isFinite(Date.parse(r.time))).sort((a,b)=>Date.parse(a.time)-Date.parse(b.time)) : [];
  const v = live.value?.value;
  const current = valid(v) ? v : typeof v==="string" && /^\d+$/.test(v) ? Number(v) : null;
  const last = records.at(-1);
  if (last && valid(current) && current >= last.views) records.push({time:new Date().toISOString(),views:current});
  const days = new Map(summarize(records).map(r=>[r.day,r]));
  const warning = !last ? (valid(current) ? "缺少历史" : "暂无数据") : !valid(current) || current < last.views ? "显示历史采样" : "";
  return {days,total:last ? records.at(-1).views : current,warning:warning && name+" "+warning};
}
function chart(){
  const root=$("chart"), w=root.clientWidth, h=root.clientHeight;
  if(!w || !h) return;
  const names=["","晶胞站","滴定站","两站合计"], colors=["","#2168db","#00867d","#2168db"];
  const choice=$("scope").selectedIndex, cols=choice?[choice]:[1,2];
  const legend=$("series");
  legend.replaceChildren();
  for(const col of cols){
    const item=document.createElement("b");
    item.style.color=colors[col];item.textContent="● "+names[col];legend.append(item);
  }
  const day=86400000,end=Date.parse(beijingDay()+"T00:00:00Z");
  const count=range || Math.max(1,1+(end-Date.parse(rows[0]?.[0]||beijingDay()))/day);
  const lookup=new Map(rows.map(r=>[r[0],r]));
  const data=Array.from({length:count},(_,i)=>{
    const key=new Date(end-(count-1-i)*day).toISOString().slice(0,10);
    return lookup.get(key)||[key];
  });
  const max=data.reduce((n,r)=>Math.max(n,...cols.map(c=>r[c]??0)),1);
  const step=Math.ceil(max/4),left=18+fmt(step*4).length*7,right=w-22,base=h-32;
  const x=i=>left+(right-left)*(i+.5)/count, y=v=>base-(base-24)*v/(4*step);
  const svg=svgNode("svg",{viewBox:"0 0 "+w+" "+h,role:"img","aria-label":"每日新增浏览量，详细数据见下表"});
  const add=(tag,attrs,text)=>svg.appendChild(svgNode(tag,attrs,text));
  const label=(xx,yy,value,fill="#62758e",anchor="middle")=>add("text",{x:xx,y:yy,"text-anchor":anchor,fill,"font-size":12},value);
  for(let j=0;j<=4;j++){
    add("line",{x1:left,x2:right,y1:y(j*step),y2:y(j*step),stroke:"#e3ebf6"});
    label(left-9,y(j*step)+4,fmt(j*step),undefined,"end");
  }
  const ticks=Math.min(count,Math.max(2,Math.floor((right-left)/46)));
  for(let j=0;j<ticks;j++){
    const i=Math.round(j*(count-1)/Math.max(1,ticks-1));
    label(x(i),h-8,data[i][0].slice(5));
  }
  const available=data.filter(r=>cols.some(c=>valid(r[c])));
  if(!available.length) label(w/2,h/2-8,"此范围暂无记录");
  for(const c of cols){
    const color=colors[c],id="fade"+c;
    const gradient=add("linearGradient",{id,x1:0,x2:0,y1:0,y2:1});
    for(const offset of [0,1]) gradient.append(svgNode("stop",{offset,"stop-color":color,"stop-opacity":offset?0:.15}));
    let points=[];
    function flush(){
      if(points.length>1){
        const line="M"+points.map(p=>p.join(",")).join(" L");
        add("path",{d:line+" V"+base+" H"+points[0][0]+" Z",fill:"url(#"+id+")"});
        add("path",{d:line,fill:"none",stroke:color,"stroke-width":2.4,"stroke-linejoin":"round","stroke-dasharray":c===2?"6 3":"none"});
      }
      points=[];
    }
    data.forEach((r,i)=>valid(r[c])?points.push([x(i),y(r[c])]):flush());
    flush();
    data.forEach((r,i)=>{
      if(!valid(r[c])) return;
      const same=cols.length===2 && r[1]===r[2];
      const px=x(i),py=y(r[c]);
      if(count<=50||available.length<10||!valid(data[i-1]?.[c])||!valid(data[i+1]?.[c]))
        add("circle",{cx:px,cy:py,r:same&&c===1?7:4.5,fill:color,stroke:"white","stroke-width":1.5});
      if(r===available.at(-1)){
        const close=cols.length===2 && valid(r[1]) && valid(r[2]) && Math.abs(y(r[1])-y(r[2]))<20;
        label(px-8,py+(close&&c===2?17:-10),fmt(r[c]),color,"end").setAttribute("font-weight","700");
      }
    });
  }
  const tip=document.createElement("div");
  tip.className="trendTip";tip.hidden=true;
  const cursor=add("line",{y1:16,y2:base,stroke:"#8197b6","stroke-dasharray":"3 4",visibility:"hidden"});
  function inspect(e){
    const i=Math.max(0,Math.min(count-1,Math.floor((e.clientX-root.getBoundingClientRect().left-left)*count/(right-left))));
    const r=data[i];
    cursor.setAttribute("x1",x(i));cursor.setAttribute("x2",x(i));cursor.setAttribute("visibility","visible");
    tip.textContent=[r[0],...(choice?[choice]:[1,2,3]).map(c=>names[c]+"  "+show(r[c]))].join("\n");
    tip.hidden=false;
    tip.style.left=Math.max(0,x(i)+155>w?x(i)-148:x(i)+12)+"px";
  }
  svg.onpointermove=svg.onpointerdown=inspect;
  svg.onpointerleave=()=>{tip.hidden=true;cursor.setAttribute("visibility","hidden");};
  root.replaceChildren(svg,tip);
}
new ResizeObserver(chart).observe($("chart"));
function render(a,b){
    const dates = [...new Set([...a.days.keys(),...b.days.keys()])].sort();
    rows = dates.map(day=>{
      const x=a.days.get(day), y=b.days.get(day);
      return [day,x?.growth,y?.growth,sum(x?.growth,y?.growth),sum(x?.total,y?.total)];
    });
    const today=rows.find(r=>r[0]===beijingDay());
    [sum(a.total,b.total),a.total,b.total].forEach((n,i)=>{
      $("n"+i).textContent=show(n);
      $("today"+i).textContent="今日新增 "+show(today?.[[3,1,2][i]]);
    });
    $("rows").replaceChildren();
    for (const row of [...rows].reverse()){
      const tr=$("rows").insertRow();
      row.forEach((v,i)=>tr.insertCell().textContent=i ? show(v) : v);
    }
    chart();
    const warnings=[a.warning,b.warning].filter(Boolean);
    $("indicator").classList.toggle("warn",!!warnings.length);
    $("status").textContent=warnings.join(" · ") || "两站已同步 · 每 30 秒刷新";
    $("export").disabled=!rows.length;
}
let cached=false;
try {
  const [stamp,a,b]=JSON.parse(localStorage.getItem("cv-overview-v2"));
  if(stamp && a.days && b.days){
    render({...a,days:new Map(a.days)},{...b,days:new Map(b.days)});
    cached=true;
    $("status").textContent="上次缓存 "+new Date(stamp).toLocaleString()+" · 同步中…";
  }
} catch {}
async function load(){
  if (busy) return;
  earlyTotals.length=0;
  busy = $("refresh").disabled = true;
  try {
    const overview=Promise.all(sites.map(readSite));
    window.cvTotals=overview.then(pair=>pair.map(site=>site.total));
    window.dispatchEvent(new Event("cv-sync"));
    const [a,b] = await overview;
    if(a.total==null && b.total==null && cached){
      $("status").textContent="同步失败 · 显示上次缓存";
      return;
    }
    render(a,b);
    if(!a.warning && !b.warning){
      cached=true;
      try { localStorage.setItem("cv-overview-v2",JSON.stringify([Date.now(),...[a,b].map(x=>({...x,days:[...x.days]}))])); } catch {}
    }
  } finally {busy=$("refresh").disabled=false;}
}
function selectTrend(){
  const scope=$("scope");
  $("trendTitle").textContent=scope.selectedIndex ? scope.selectedOptions[0].text+" · 浏览量趋势" : "浏览量趋势";
  document.querySelectorAll(".openTrend").forEach(button=>{
    button.setAttribute("aria-pressed",String(Number(button.dataset.site)===scope.selectedIndex));
  });
  chart();
}
$("scope").onchange=selectTrend;
document.querySelectorAll(".openTrend").forEach(button=>button.onclick=()=>{
  $("scope").selectedIndex=Number(button.dataset.site);
  selectTrend();
  $("scope").focus({preventScroll:true});
  $("scope").closest(".panel").scrollIntoView({block:"start",behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"instant":"smooth"});
});
selectTrend();
document.querySelectorAll("[data-range]").forEach(button=>button.onclick=()=>{
  range=Number(button.dataset.range);
  document.querySelectorAll("[data-range]").forEach(b=>b.setAttribute("aria-pressed",String(b===button)));
  chart();
});
$("export").onclick=()=>{
  const csv="\uFEFF日期,晶胞新增,滴定新增,合计新增,累计合计\n"+rows.map(row=>row.join(",")).join("\n");
  const link=document.createElement("a");
  link.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  link.download="chemistry-visible.csv";
  link.click();
  setTimeout(()=>URL.revokeObjectURL(link.href),1000);
};
$("refresh").onclick=load;
load();
setInterval(load,30000);
