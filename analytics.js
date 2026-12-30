(() => {
  "use strict";
  const $=id=>document.getElementById(id),A=globalThis.BharatAnalytics,F=globalThis.Fundamentals;
  const fmt=v=>v==null?"—":typeof v==="number"?v.toLocaleString("en-IN",{maximumFractionDigits:2}):String(v);
  const timestamp=v=>v&&Number.isFinite(Date.parse(v))?new Date(v).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"}):"—";
  let workspace={version:1,watch:[],holdings:[]},quoteData=null,busy=false,configured=false,priceRows=[],priceSource="";
  const color={close:"#102c2b",sma20:"#0d766e",sma50:"#c26b14",sma100:"#7450a0",sma200:"#2563b4",ema20:"#387d29",ema50:"#c33b60",rsi:"#7450a0",macd:"#0d766e",signal:"#c26b14"};
  const money=v=>v==null?"—":"₹"+fmt(v);
  function tbl(target,heads,rows,remove){
    target.replaceChildren();const head=target.createTHead().insertRow();
    for(const h of heads){const t=document.createElement("th");t.textContent=h;head.append(t);}
    const body=target.createTBody();
    for(const row of rows){const tr=body.insertRow();for(const v of row.values)tr.insertCell().textContent=fmt(v);
      if(remove){const button=document.createElement("button");button.type="button";button.textContent="Remove";button.disabled=busy;button.setAttribute("aria-label","Remove "+row.key);button.addEventListener("click",()=>remove(row.key));tr.insertCell().append(button);}
    }
  }
  function chart(canvas,rows,series,axisLabel,range=null){
    const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    ctx.clearRect(0,0,w,h);
    const values=rows.flatMap(r=>series.map(s=>r[s.key])).filter(Number.isFinite);
    if(!values.length){canvas.hidden=true;return false;}
    canvas.hidden=false;
    const low=range?.[0]??Math.min(...values),high=range?.[1]??Math.max(...values),span=high-low||1;
    const left=92,right=w-20,top=24,bottom=h-38;
    const x=i=>left+(right-left)*i/Math.max(rows.length-1,1);
    const y=v=>high===low?(top+bottom)/2:bottom-(v-low)/span*(bottom-top);
    ctx.font="13px system-ui";ctx.textAlign="right";ctx.fillStyle="#465956";
    for(let i=0;i<=4;i++){const value=low+(high-low)*i/4,py=y(value);if(high===low&&i>0)continue;ctx.strokeStyle="#dce6e3";ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(left,py);ctx.lineTo(right,py);ctx.stroke();ctx.fillText(fmt(value),left-8,py+4);}
    ctx.save();ctx.beginPath();ctx.rect(left-4,top-4,right-left+8,bottom-top+8);ctx.clip();
    for(const s of series){
      ctx.strokeStyle=s.color;ctx.fillStyle=s.color;ctx.lineWidth=s.key==="close"?2.5:1.8;
      let active=false;ctx.beginPath();
      rows.forEach((r,i)=>{const v=r[s.key];if(!Number.isFinite(v)){active=false;return;}if(active)ctx.lineTo(x(i),y(v));else ctx.moveTo(x(i),y(v));active=true;});ctx.stroke();
      if(rows.length<=15)rows.forEach((r,i)=>{if(Number.isFinite(r[s.key])){ctx.beginPath();ctx.arc(x(i),y(r[s.key]),3,0,Math.PI*2);ctx.fill();}});
    }
    ctx.restore();
    ctx.fillStyle="#465956";ctx.textAlign="left";ctx.fillText(axisLabel,left,12);ctx.fillText(String(rows[0].date??rows[0].year),left,h-10);ctx.textAlign="right";ctx.fillText(String(rows.at(-1).date??rows.at(-1).year),right,h-10);ctx.textAlign="left";
    return true;
  }
  function legend(target,series){target.replaceChildren();for(const s of series){const span=document.createElement("span"),mark=document.createElement("i");mark.style.background=s.color;span.append(mark,document.createTextNode(s.label));target.append(span);}}
  function showIndicators(){
    if(!priceRows.length)return;
    const chosen=[{key:"close",label:"Close",color:color.close},...[...document.querySelectorAll("[data-indicator]")].filter(x=>x.checked).map(x=>({key:x.dataset.indicator,label:x.dataset.indicator.toUpperCase().replace("SMA","SMA ").replace("EMA","EMA "),color:color[x.dataset.indicator]}))];
    chart($("technical-price"),priceRows,chosen,"₹ / share");legend($("technical-legend"),chosen);
    chart($("technical-rsi"),priceRows,[{key:"rsi",color:color.rsi}],"RSI (0–100)",[0,100]);
    chart($("technical-macd"),priceRows,[{key:"macd",color:color.macd},{key:"signal",color:color.signal}],"MACD / signal (₹)");
    const last=priceRows.at(-1);
    const keys=["close","sma20","sma50","sma100","sma200","ema20","ema50","rsi","macd","signal","histogram"];
    tbl($("technical-table"),["Metric","Latest value"],keys.map(k=>({values:[k.toUpperCase(),last[k]]})));
    $("technical-status").textContent=priceSource+" · "+priceRows.length+" daily closes · "+priceRows[0].date+" to "+last.date+". — means insufficient history. RSI and MACD charts use only available values.";
    $("technical-extra").hidden=false;
  }
  function loadPrices(rows,source){priceRows=A.indicators(rows);priceSource=source;showIndicators();}
  for(const box of document.querySelectorAll("[data-indicator]"))box.addEventListener("change",showIndicators);
  $("technical-file").addEventListener("change",async e=>{
    const f=e.target.files[0];if(!f)return;
    try{if(f.size>500000)throw Error("Price CSV must be at most 500 KB.");loadPrices(A.parseCloses(await f.text()),"User-provided CSV: "+f.name);}
    catch(err){$("technical-status").textContent="Import failed: "+err.message+" Previous chart retained.";}finally{e.target.value="";}
  });
  window.addEventListener("bharat-history",e=>{try{loadPrices(e.detail.rows,e.detail.source);}catch(err){$("technical-status").textContent="Technical calculation failed: "+err.message;}});
  window.addEventListener("bharat-financial-chart",e=>{
    const rows=e.detail.map(r=>({...r,year:"FY"+r.year,net_pct:r.net_margin==null?null:r.net_margin*100,ebit_pct:r.ebit_margin==null?null:r.ebit_margin*100,roe_pct:r.roe==null?null:r.roe*100}));
    const profits=[{key:"net_pct",label:"Net margin",color:"#0d766e"},{key:"ebit_pct",label:"EBIT margin",color:"#c26b14"},{key:"roe_pct",label:"ROE",color:"#7450a0"}];
    const balances=[{key:"debt",label:"Debt",color:"#b84b31"},{key:"cash",label:"Cash",color:"#2563b4"},{key:"cfo",label:"Operating cash flow",color:"#0d766e"}];
    chart($("financial-margin-chart"),rows,profits,"%");legend($("financial-margin-legend"),profits);
    chart($("financial-cash-chart"),rows,balances,"₹ crore");legend($("financial-cash-legend"),balances);
    $("financial-chart-note").textContent="Gaps represent missing data. Original figures and precise ratios remain in the financial history table.";
  });
  function update(next){workspace=A.workspace(next);quoteData=null;render();$("tracking-status").textContent="Workspace changed. Refresh private quotes or use manual prices.";}
  function render(){
    const q=new Map((quoteData||[]).map(r=>[r.key,r]));
    tbl($("watch-table"),["Instrument","Label / symbol","LTP (₹)","Change (%)","Last trade IST","Snapshot status","Action"],workspace.watch.map(r=>({key:r.key,values:[r.key,r.label||q.get(r.key)?.symbol,q.get(r.key)?.price,q.get(r.key)?.change_percent,timestamp(q.get(r.key)?.last_trade),quoteData?q.get(r.key)?.state||"Unavailable":"Not fetched"]})),key=>update({...workspace,watch:workspace.watch.filter(r=>r.key!==key)}));
    const p=A.portfolio(workspace,quoteData);
    tbl($("portfolio-table"),["Instrument","Label","Shares","Average cost","Price","Cost (₹)","Marked value (₹)","Unrealized P/L (₹)","Return (%)","Price source/status","Last trade IST","Action"],p.rows.map(r=>({key:r.key,values:[r.key,r.label,r.quantity,r.average_cost,r.price,r.cost,r.value,r.profit,r.return_pct,r.source,timestamp(r.last_trade)]})),key=>update({...workspace,holdings:workspace.holdings.filter(r=>r.key!==key)}));
    $("portfolio-cost").textContent=money(p.cost);$("portfolio-value").textContent=money(p.marked_value);$("portfolio-profit").textContent=money(p.marked_profit);$("portfolio-coverage").textContent=p.covered+" of "+p.total+" holdings priced · "+money(p.marked_cost)+" cost covered. Values may be partial.";
    $("tracking-refresh").disabled=busy||!configured||(!workspace.watch.length&&!workspace.holdings.length);
    $("tracking-export").disabled=busy||(!workspace.watch.length&&!workspace.holdings.length);
    $("tracking-manual").disabled=busy;$("tracking-clear").disabled=busy;for(const e of [...$("watch-form").elements,...$("portfolio-form").elements])e.disabled=busy;
    const allocation=p.rows.filter(r=>r.value!==null&&r.value>0);
    const root=$("portfolio-allocation");root.replaceChildren();
    if(allocation.length&&p.marked_value>0){for(const r of allocation){
      const line=document.createElement("div"),text=document.createElement("span"),track=document.createElement("div"),bar=document.createElement("div");line.className="allocation-line";track.className="allocation-track";bar.className="allocation-fill";
      const pct=r.value/p.marked_value*100;text.textContent=(r.label||r.key)+" · "+fmt(pct)+"%";bar.style.width=pct+"%";track.append(bar);line.append(text,track);root.append(line);
    }}
  }
  function add(type,record){
    if(busy)throw Error("Wait for quote retrieval.");
    const next={...workspace,[type]:[...workspace[type].filter(r=>r.key!==record.key),record]};
    update(next);
  }
  $("watch-form").addEventListener("submit",e=>{e.preventDefault();try{add("watch",{key:A.key($("watch-exchange").value,$("watch-isin").value),label:$("watch-label").value});e.target.reset();}catch(err){$("tracking-status").textContent=err.message;}});
  $("portfolio-form").addEventListener("submit",e=>{e.preventDefault();try{add("holdings",{key:A.key($("holding-exchange").value,$("holding-isin").value),label:$("holding-label").value,quantity:$("holding-qty").valueAsNumber,average_cost:$("holding-cost").valueAsNumber,manual_price:$("holding-price").value===""?null:$("holding-price").valueAsNumber});e.target.reset();}catch(err){$("tracking-status").textContent=err.message;}});
  async function api(path){const res=await fetch(path,{headers:{"X-Bharat-Local":"1"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});const d=await res.json();if(!res.ok)throw Error(d.error||"Private connection failed.");return d;}
  $("tracking-refresh").addEventListener("click",async()=>{
    if(busy||!configured)return;
    const keys=[...new Set([...workspace.watch,...workspace.holdings].map(r=>r.key))];if(!keys.length)return;
    const auto=$("market-auto");if(auto.checked){auto.checked=false;auto.dispatchEvent(new Event("change"));}
    busy=true;quoteData=[];render();$("tracking-status").textContent="Fetching private quote snapshot…";
    try{const snap=await api("/api/market/quotes?keys="+encodeURIComponent(keys.join(",")));
      if(!Array.isArray(snap.quotes)||snap.quotes.some(q=>!keys.includes(q.key)))throw Error("Unexpected quote identity.");
      A.portfolio(workspace,snap.quotes);quoteData=snap.quotes;
      $("tracking-status").textContent="Upstox retrieved "+timestamp(snap.retrieved_at)+" IST. Snapshot values may be older trades; not a live stream.";
    }catch(err){quoteData=[];$("tracking-status").textContent="Quote refresh unavailable: "+err.message+" Manual prices not substituted.";}
    finally{busy=false;render();}
  });
  $("tracking-manual").addEventListener("click",()=>{if(busy)return;quoteData=null;render();$("tracking-status").textContent="Manual prices selected. Watchlist quotes cleared; no live data."});
  $("tracking-export").addEventListener("click",()=>{
    if(busy)return;
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([JSON.stringify(workspace,null,2)],{type:"application/json"}));a.download="bharat-private-workspace.json";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
    $("tracking-status").textContent="Private workspace exported. Keep it secure; provider quotes were not included.";
  });
  $("tracking-import").addEventListener("change",async e=>{
    const f=e.target.files[0];if(!f)return;
    try{if(busy)throw Error("Wait for quote retrieval.");if(f.size>100000)throw Error("Workspace file must be at most 100 KB.");const next=A.workspace(JSON.parse(await f.text()));if(busy)throw Error("Wait for quote retrieval.");update(next);$("tracking-status").textContent="Private workspace imported; quotes not loaded.";}catch(err){$("tracking-status").textContent="Import failed: "+err.message;}finally{e.target.value="";}
  });
  $("tracking-clear").addEventListener("click",()=>{if(!busy)update({version:1,watch:[],holdings:[]});});
  render();
  if(location.protocol==="http:"&&["localhost","127.0.0.1"].includes(location.hostname))api("/api/market/status").then(d=>{configured=d.configured===true;render();}).catch(()=>{});
})();