(() => {
  const el=id=>document.getElementById(id);
  const models={
    diamond:"金刚石",fluorite:"萤石",copper:"铜",hcp:"六方密堆积",nacl:"氯化钠",co2:"干冰",c60:"C₆₀",magnetite:"磁铁矿",sphalerite:"闪锌矿",hematite:"赤铁矿",graphite:"石墨",cscl:"氯化铯",sio2:"二氧化硅",
    titration:"英文滴定","titration-cn":"中文滴定",benzene:"苯"
  };
  const crystal="/diamond-unit-cell-interactive/en/", chem="/chemistry-3d-library/";
  const isChem=id=>["titration","titration-cn","benzene"].includes(id);
  const landing=el("landing"),video=el("video");
  landing.add(new Option("英文晶胞首页",crystal));
  landing.add(new Option("滴定站首页",chem));
  for(const [id,name] of Object.entries(models)) landing.add(new Option(name,isChem(id)?chem+id+".html":crystal+"viewer.html?id="+id));
  for(let i=1;i<=20;i++) video.add(new Option("视频 "+i,"v"+String(i).padStart(2,"0")));
  function link(){
    const u=new URL(landing.value,location.origin);
    u.searchParams.set("utm_source","youtube");
    u.searchParams.set("utm_medium","video");
    u.searchParams.set("utm_content",video.value);
    el("tracked").value=u.href;
    el("copyURL").textContent="复制链接";
  }
  el("copyURL").onclick=async()=>{
    try {await navigator.clipboard.writeText(el("tracked").value);el("copyURL").textContent="已复制";}
    catch {el("tracked").select();el("copyURL").textContent="请手动复制";}
  };
  landing.onchange=link;
  video.onchange=()=>{link();loadDetail();};
  link();
  const definitions=[
    "按页面浏览次数统计，包含站内及两站间跳转。直接或未知包括浏览器隐藏来源的访问。未归因是累计浏览量减去已分类次数，可能包含早期浏览、漏报或同步延迟。",
    "打开次数按模型页加载计算。操作次数按触碰画布、使用控件或缩放的页面计，每次打开最多计一次。",
    "按页面在前台可见的累计时间统计，包含首页。达到较长时长的页面也计入较短时长，各行不能相加。",
    "按带有该编号的 YouTube 链接进入的次数统计。链接被转发后仍计入本编号。"
  ];
  const buttons=[...el("tabs").children];
  let tab=0,version=0;
  async function read(key){
    try {
      const r=await fetch("https://countapi.mileshilliard.com/api/v1/get/cv26_h9q_"+key,{cache:"no-store",credentials:"omit",referrerPolicy:"no-referrer",signal:AbortSignal.timeout(8000)});
      const body=await r.json();
      if(r.status===404 && body.error==="Key not found") return 0;
      if(r.ok && Number.isSafeInteger(body.value) && body.value>=0) return body.value;
    }catch{}
    return null;
  }
  function draw(data){
    const body=el("detail");
    body.replaceChildren();
    if(tab===1) data.sort((a,b)=>(b[1]??-1)-(a[1]??-1));
    for(const [name,a,b] of data){
      const last=Number.isInteger(a)&&Number.isInteger(b) ? (tab===1 ? (a ? (100*b/a).toFixed(1)+"%" : "—") : a+b) : null;
      const tr=body.insertRow();
      for(const v of [name,a,b,last]) tr.insertCell().textContent=v??"—";
    }
  }
  async function loadDetail(){
    const token=++version;
    buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===tab)));
    el("campaign").hidden=tab!==3;
    el("definition").textContent=definitions[tab];
    el("labels").replaceChildren();
    const header=el("labels").insertRow();
    for(const title of tab===1?["模型","打开","有操作","互动率"]:[["来源","","停留","视频"][tab],"晶胞站","滴定站","合计"]){
      const th=document.createElement("th");th.textContent=title;header.append(th);
    }
    const entries=Object.entries([{youtube:"YouTube",google:"Google",other:"其他来源",direct:"直接或未知",internal:"站内及跨站跳转"},models,{sec10:"≥ 10 秒",sec30:"≥ 30 秒",sec60:"≥ 1 分钟",sec180:"≥ 3 分钟"},{[video.value]:video.selectedOptions[0].text}][tab]);
    const data=entries.map(([,name])=>[name,null,null]);
    const cache="cv-insights-v2-"+tab+(tab===3?video.value:"");
    draw(data);
    const note=el("syncText");
    note.textContent="正在读取累计数据…";
    try{
      const prev=JSON.parse(localStorage.getItem(cache));
      if(prev){draw(prev.data);note.textContent="显示缓存 · "+prev.time+" · 更新中…";}
    }catch{}
    const jobs=[];
    entries.forEach(([id],i)=>{
      const prefix=isChem(id)?"t_":"c_";
      const keys=tab===1?[prefix+"open_"+id,prefix+"use_"+id]:["c_"+id,"t_"+id];
      keys.forEach((key,j)=>jobs.push(async()=>{data[i][j+1]=await read(key);}));
    });
    async function worker(){
      while(token===version && jobs.length) await jobs.shift()();
    }
    const totals=tab===0 ? window.cvTotals : null;
    const [,counts]=await Promise.all([Promise.all(Array.from({length:5},worker)), totals]);
    if(token!==version)return;
    let mismatch=false;
    if(tab===0 && counts){
      const gap=counts.map((total,i)=>{
        if(!Number.isInteger(total)||data.some(row=>row[i+1]===null))return null;
        const delta=total-data.reduce((n,row)=>n+row[i+1],0);
        if(delta<0){mismatch=true;return null;}
        return delta;
      });
      data.push(["未归因",...gap],["累计浏览量",...counts]);
    }
    draw(data);
    const time=new Date().toLocaleString("zh-CN",{timeZone:"Asia/Shanghai"});
    const failed=data.some(row=>row.includes(null));
    note.textContent="自功能上线起累计 · "+time+" 更新"+(mismatch?" · 来源数超过累计，数据暂未同步":failed?" · 部分数据读取失败，显示为 —":"");
    if(!failed)try{localStorage.setItem(cache,JSON.stringify({data,time}));}catch{}
  }
  buttons.forEach((b,i)=>b.onclick=()=>{tab=i;loadDetail();});
  el("syncDetail").onclick=()=>tab===0 ? load() : loadDetail();
  window.addEventListener("cv-sync",()=>{if(tab===0)loadDetail();});
  el("refresh").addEventListener("click",()=>{if(tab!==0)loadDetail();});
  loadDetail();
})();
