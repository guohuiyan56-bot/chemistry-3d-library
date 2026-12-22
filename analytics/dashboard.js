"use strict";
const $ = id => document.getElementById(id);
const fmt = n => n.toLocaleString("zh-CN");
const beijingDay = () => new Date(Date.now() + 8 * 3600000).toISOString().slice(0, 10);
let daily = [], range = 7;

function summarize(items) {
  const groups = new Map();
  let previous = null;
  for (const item of items) {
    if (!item || typeof item.time !== "string" || !/^\d{4}-\d{2}-\d{2}T/.test(item.time) ||
        !Number.isSafeInteger(item.views) || item.views < 0 || !Number.isFinite(Date.parse(item.time))) continue;
    const day = new Date(Date.parse(item.time) + 8 * 3600000).toISOString().slice(0,10);
    if (!groups.has(day)) groups.set(day, {day, growth:0, total:0});
    const group = groups.get(day);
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
function drawChart() {
  const root = $("chart");
  root.replaceChildren();
  const cutoff = new Date(Date.parse(beijingDay() + "T00:00:00Z") - (range - 1) * 86400000).toISOString().slice(0,10);
  const shown = daily.filter(d => !range || d.day >= cutoff);
  if (!shown.length) { root.textContent = "此范围暂无记录"; return; }
  const svg = svgNode("svg", {viewBox:"0 0 760 260", role:"img", "aria-label":"每日浏览记录增量，数值见下方明细"});
  const max = Math.max(1, ...shown.map(d => d.growth));
  const scale = Math.ceil(max / 4) * 4;
  for (let i=0; i<=4; i++) {
    const y = 215 - i * 49;
    svg.append(svgNode("line", {x1:48,y1:y,x2:746,y2:y,stroke:"#dce6da","stroke-width":1}));
    svg.append(svgNode("text", {x:38,y:y+4,"text-anchor":"end",fill:"#50647d","font-size":12}, fmt(scale*i/4)));
  }
  const step = 690 / shown.length;
  shown.forEach((d,i) => {
    const x = 52 + step*i + step*.15, height = d.growth / scale * 196;
    const rect = svgNode("rect", {x,y:215-height,width:Math.max(1,step*.7),height:height,rx:Math.min(5,step*.15),fill:"#2275ca"});
    rect.append(svgNode("title", {}, d.day + " · " + fmt(d.growth) + " 次"));
    svg.append(rect);
    const interval = Math.max(1, Math.ceil(shown.length / 7));
    if (i % interval === 0 || i === shown.length-1 && shown.length < 8) {
      svg.append(svgNode("text", {x:x+step*.35,y:239,"text-anchor":"middle",fill:"#50647d","font-size":12}, d.day.slice(5)));
    }
  });
  root.append(svg);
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
  const col = [3,1,2][$("scope").selectedIndex];
  daily = rows.filter(r=>valid(r[col])).map(r=>({day:r[0],growth:r[col]}));
  drawChart();
}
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
  const [stamp,a,b]=JSON.parse(localStorage.getItem("cv-overview"));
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
    const [a,b] = await Promise.all(sites.map(readSite));
    if(a.total==null && b.total==null && cached){
      $("status").textContent="同步失败 · 显示上次缓存";
      return;
    }
    render(a,b);
    if(!a.warning && !b.warning){
      cached=true;
      try { localStorage.setItem("cv-overview",JSON.stringify([Date.now(),...[a,b].map(x=>({...x,days:[...x.days]}))])); } catch {}
    }
  } finally {busy=$("refresh").disabled=false;}
}
$("scope").onchange=chart;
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
