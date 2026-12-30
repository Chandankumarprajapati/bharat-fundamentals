(() => {
  "use strict";
  const $=id=>document.getElementById(id), R=globalThis.BharatResearch, F=globalThis.Fundamentals;
  const form=$("research-form"), message=$("research-status"), table=$("research-table");
  const fmt=v=>v==null?"—":typeof v==="number"?v.toLocaleString("en-IN",{maximumFractionDigits:2}):String(v);
  const stamp=x=>new Date(x).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"});
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  let statements=[], context=null, busy=false, announcements=[], modelRevision=0;
  function render(target,heads,rows){
    target.replaceChildren(); const head=target.createTHead().insertRow();
    for(const label of heads){const th=document.createElement("th");th.textContent=label;head.append(th);}
    const body=target.createTBody();for(const row of rows){const tr=body.insertRow();for(const value of row)tr.insertCell().textContent=fmt(value);}
  }
  function save(filename,rows,columns){
    const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([F.csv(rows,columns)],{type:"text/csv;charset=utf-8"}));a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);
  }
  async function call(path){
    const res=await fetch(path,{headers:{"X-Bharat-Local":"1"},cache:"no-store",redirect:"error",signal:AbortSignal.timeout(15000)});
    const data=await res.json();if(!res.ok)throw Error(data.error||"Request failed.");return data;
  }
  function isin(raw){const id=raw.trim().toUpperCase();if(!/^IN[A-Z0-9]{10}$/.test(id))throw Error("Enter a 12-character Indian ISIN.");return id;}
  function request(kind,id,extra={}){
    return call("/api/research?"+new URLSearchParams({kind,isin:id,...extra})).then(s=>{
      if(s.isin!==id||s.kind!==kind)throw Error("Unexpected response identity.");return s;
    });
  }
  function clear(){
    table.replaceChildren();$("research-price-chart").hidden=true;$("research-price-caption").textContent="";
    $("research-import").disabled=true;statements=[];context=null;
  }
  function pauseQuotes(){if($("market-auto").checked){$("market-auto").checked=false;$("market-auto").dispatchEvent(new Event("change"));}}
  function lock(on){busy=on;for(const e of form.elements)e.disabled=on;$("screen-run").disabled=on;$("compare-run").disabled=on;}
  function graph(rows){
    const canvas=$("research-price-chart");canvas.hidden=false;
    const ctx=canvas.getContext("2d"),w=canvas.width,h=canvas.height;
    const values=rows.map(r=>r.close),lo=Math.min(...values),hi=Math.max(...values),span=hi-lo||1;
    const x=i=>75+i*(w-95)/Math.max(1,rows.length-1),y=v=>h-45-(hi===lo?0.5:(v-lo)/span)*(h-70);
    ctx.clearRect(0,0,w,h);ctx.font="14px system-ui";ctx.fillStyle="#52615e";ctx.strokeStyle="#dae6e2";
    for(let i=0;i<=4;i++){const v=lo+(hi-lo)*i/4,py=hi===lo?h/2:y(v);ctx.beginPath();ctx.moveTo(75,py);ctx.lineTo(w-20,py);ctx.stroke();if(hi!==lo||i===0)ctx.fillText(fmt(v),4,py+4);}
    ctx.strokeStyle="#0d766e";ctx.lineWidth=2.5;ctx.beginPath();rows.forEach((r,i)=>i?ctx.lineTo(x(i),y(r.close)):ctx.moveTo(x(i),y(r.close)));ctx.stroke();
    if(rows.length===1){ctx.beginPath();ctx.arc(x(0),y(rows[0].close),4,0,Math.PI*2);ctx.fillStyle="#0d766e";ctx.fill();}
    ctx.fillStyle="#52615e";ctx.fillText(rows[0].date,75,h-12);ctx.textAlign="right";ctx.fillText(rows.at(-1).date,w-20,h-12);ctx.textAlign="left";
    $("research-price-caption").textContent=rows.length+" daily candles · "+rows[0].date+" to "+rows.at(-1).date+" · Closing price ₹"+fmt(rows.at(-1).close)+". Provider adjustment basis not verified.";
  }
  form.addEventListener("submit",async e=>{
    e.preventDefault();if(busy)return;clear();pauseQuotes();lock(true);
    try{
      const id=isin($("research-isin").value),basis=$("research-basis").value,kind=$("research-kind").value;
      message.textContent="Fetching "+id+"…";
      if(kind==="statements"){
        const fetched=[];
        for(const k of ["income-statement","balance-sheet","cash-flow"]){fetched.push(await request(k,id,{basis}));await wait(550);}
        const rows=fetched.flatMap(s=>R.statementRows(s.data,s.kind,basis).map(r=>[s.kind,r.section,r.item,r.period,r.value]));
        render(table,["Statement","Section","Line item","Reported period","₹ crore*"],rows);
        statements=fetched;context={id,basis};$("research-import").disabled=R.reviewedRows(statements,basis,id).length===0;
        message.textContent=id+" · "+basis+" · annual provider statements retrieved "+stamp(fetched.at(-1).retrieved_at)+" IST. *EPS and other per-share items retain their reported scale; check original filings.";
      }else{
        const s=await request(kind,id,kind==="history"?{exchange:$("research-exchange").value,days:$("research-days").value}:{});
        if(kind==="history"){
          const rows=R.candles(s.data);if(!rows.length)throw Error("No valid daily candles returned.");
          graph(rows);window.dispatchEvent(new CustomEvent("bharat-history",{detail:{rows,source:id+" · "+$("research-exchange").value+" · Upstox history retrieved "+stamp(s.retrieved_at)+" IST"}}));render(table,["Date","Open","High","Low","Close","Volume"],rows.slice(-30).reverse().map(r=>[r.date,r.open,r.high,r.low,r.close,r.volume]));
        }else if(kind==="share-holdings")render(table,["Holder category","Reporting period","Holding (%)"],R.holdings(s.data));
        else if(kind==="corporate-actions")render(table,["Action","Effective date","Amount","Ratio","Announcement / event details"],R.actions(s.data));
        else if(kind==="key-ratios")render(table,["Ratio","Company","Sector"],s.data.map(r=>[r.name,r.company_value,r.sector_value]));
        message.textContent=id+" · "+kind+" · Upstox retrieved "+stamp(s.retrieved_at)+" IST. Verify original disclosures. "+(kind==="corporate-actions"?"Not a complete exchange announcement feed.":"");
      }
      if(!table.tBodies[0]?.rows.length)message.textContent+=" No rows returned.";
    }catch(err){clear();message.textContent="Unavailable: "+err.message;}finally{lock(false);}
  });
  $("research-import").addEventListener("click",()=>{
    if(!context)return;
    try{
      const rows=R.reviewedRows(statements,context.basis,context.id);if(!rows.length)throw Error("No safely mapped March annual metrics.");
      save("review-"+context.id+"-"+context.basis+".csv",rows,F.fields);
      message.textContent="Partial review CSV downloaded. Verify reported figures and fill missing FCFF, shares, debt, cash and other metrics using original filings before importing.";
    }catch(err){message.textContent=err.message;}
  });
  form.addEventListener("change",()=>{if(!busy){clear();message.textContent="Selection changed. Fetch research to update.";}});
  $("screen-form").addEventListener("submit",async e=>{
    e.preventDefault();if(busy)return;pauseQuotes();lock(true);
    const out=$("screen-status"),results=[]; $("screen-table").replaceChildren();
    try{
      const ids=[...new Set($("screen-isins").value.split(/[\s,]+/).filter(Boolean).map(isin))];
      if(!ids.length||ids.length>10)throw Error("Enter one to ten distinct ISINs.");
      const pe=$("screen-pe").valueAsNumber,roe=$("screen-roe").valueAsNumber;
      if(!Number.isFinite(pe)||pe<=0||!Number.isFinite(roe))throw Error("Specify valid maximum P/E and minimum ROE.");
      for(const id of ids){
        out.textContent="Fetching "+id+" ("+(results.length+1)+"/"+ids.length+")";
        try{const s=await request("key-ratios",id),r=R.screen(s.data,pe,roe);results.push([id,r.pe,r.roe,r.roce,r.status,stamp(s.retrieved_at)]);}
        catch(err){results.push([id,null,null,null,"Unavailable: "+err.message,null]);}
        render($("screen-table"),["ISIN","P/E","ROE (%)","ROCE (%)","Filter status","Retrieved IST"],results);await wait(550);
      }
      out.textContent="Finished screening "+ids.length+" requested securities; no market-wide coverage or recommendation.";
    }catch(err){out.textContent=err.message;}finally{lock(false);}
  });
  $("compare-form").addEventListener("submit",async e=>{
    e.preventDefault();if(busy)return;pauseQuotes();lock(true);
    const out=$("compare-status"),t=$("compare-table");t.replaceChildren();
    try{
      if(!$("compare-confirm").checked||$("data-status").textContent.includes("Fictional"))throw Error("Import real financial data and confirm that the DCF assumptions and ISIN refer to the same company.");
      const id=isin($("compare-isin").value),exchange=$("compare-exchange").value,key=exchange+"|"+id;
      const assumptions=Object.fromEntries(["fcff","growth","discount","terminal","years","debt","cash","shares"].map(k=>[k,$(k).valueAsNumber]));
      for(const k of ["growth","discount","terminal"])assumptions[k]/=100;
      const result=F.dcf(assumptions), company=$("company").value, revision=modelRevision;
      out.textContent="Fetching price for "+id+"…";
      const snapshot=await call("/api/market/quotes?keys="+encodeURIComponent(key));
      if(revision!==modelRevision||company!==$("company").value||Object.entries(assumptions).some(([k,v])=>v!==$(k).valueAsNumber/(["growth","discount","terminal"].includes(k)?100:1)))throw Error("Model changed during retrieval. Recalculate.");
      const q=snapshot.quotes.find(q=>q.key===key);
      const r=R.valueComparison(result.perShare,q?.price);
      render(t,["Company","Exchange","ISIN","Model value (₹)","LTP (₹)","Difference (₹)","Model / price − 1 (%)","Last trade IST","Trade status"],[[company,exchange,id,r.value,r.price,r.difference,r.relative,q.last_trade?stamp(q.last_trade):null,q.state]]);
      out.textContent="Snapshot retrieved "+stamp(snapshot.retrieved_at)+" IST. Hypothetical model comparison, not a price target.";
    }catch(err){out.textContent=err.message;}finally{lock(false);$("compare-confirm").checked=false;}
  });
  function invalidateComparison(){modelRevision++;$("compare-table").replaceChildren();$("compare-confirm").checked=false;$("compare-status").textContent="Model or selection changed; confirm identity and compare again.";}
  $("dcf-form").addEventListener("input",invalidateComparison);
  $("company").addEventListener("input",invalidateComparison);
  $("compare-form").addEventListener("input",e=>{if(e.target.id!=="compare-confirm")invalidateComparison();});
  window.addEventListener("bharat-dataset-changed",invalidateComparison);
  $("announcement-form").addEventListener("submit",e=>{
    e.preventDefault();try{
      const id=isin($("announcement-isin").value),date=$("announcement-date").value,exchange=$("announcement-exchange").value,title=$("announcement-title").value.trim(),url=new URL($("announcement-url").value);
      if(!date||!title||url.protocol!=="https:"||url.username||url.password||!(/(^|\.)nseindia\.(com|in)$/.test(url.hostname)||/(^|\.)bseindia\.com$/.test(url.hostname)))throw Error("Enter a date, title and official NSE/BSE HTTPS filing link.");
      if(exchange==="NSE"&&!/(^|\.)nseindia\.(com|in)$/.test(url.hostname)||exchange==="BSE"&&!/(^|\.)bseindia\.com$/.test(url.hostname))throw Error("Filing URL does not match the chosen exchange.");
      announcements.push({isin:id,date,exchange,title,source:url.href});
      render($("announcement-table"),["ISIN","Date","Exchange","Title","Official filing URL"],announcements.map(r=>[r.isin,r.date,r.exchange,r.title,r.source]));
      $("announcement-export").disabled=false;$("announcement-status").textContent="Added to this session. Export before reloading.";
    }catch(err){$("announcement-status").textContent=err.message;}
  });
  $("announcement-export").addEventListener("click",()=>save("announcement-log.csv",announcements,["isin","date","exchange","title","source"]));
  if(location.protocol!=="http:"||!["127.0.0.1","localhost"].includes(location.hostname))return;
  call("/api/market/status").then(d=>{
    if(d.configured!==true)return;
    for(const id of ["research-form","screen-form","compare-form"])$(id).hidden=false;
    message.textContent="Private connection configured. Choose company and research type.";
  }).catch(()=>{message.textContent="Start the optional private local server to retrieve provider data.";});
})();