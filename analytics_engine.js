(function(root,factory){const api=factory();if(typeof module==="object"&&module.exports)module.exports=api;else root.BharatAnalytics=api;})(globalThis,()=>{
  "use strict";
  const finite=v=>typeof v==="number"&&Number.isFinite(v);
  const K=/^(?:NSE_EQ|BSE_EQ)\|IN[A-Z0-9]{10}$/;
  const periods=[20,50,100,200];
  function prices(rows){
    if(!Array.isArray(rows)||!rows.length||rows.length>5000)throw Error("Provide 1–5,000 daily closes.");
    const seen=new Set();
    return rows.map(r=>{
      const date=r.date,close=r.close,dt=new Date(date+"T00:00:00Z");
      if(typeof date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(date)||!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==date||!finite(close)||close<=0||close>1e12||seen.has(date))throw Error("Invalid or duplicate date/close.");
      seen.add(date);return {date,close};
    }).sort((a,b)=>a.date.localeCompare(b.date));
  }
  function parseCloses(csv){
    if(typeof csv!=="string"||csv.length>500000)throw Error("Price CSV must be at most 500 KB.");
    const lines=csv.replace(/^\uFEFF/,"").trim().split(/\r?\n/);
    if(lines.shift()?.trim().toLowerCase()!=="date,close")throw Error("Use the header date,close and ISO dates (YYYY-MM-DD).");
    return prices(lines.filter(l=>l.trim()).map(l=>{const cells=l.split(",").map(x=>x.trim());if(cells.length!==2||!/^\d+(?:\.\d+)?$/.test(cells[1]))throw Error("Invalid CSV row; use date,close.");return {date:cells[0],close:Number(cells[1])};}));
  }
  function sma(values,n){let sum=0;return values.map((v,i)=>{sum+=v;if(i>=n)sum-=values[i-n];return i>=n-1?sum/n:null;});}
  function ema(values,n){
    let sum=0,prev=null,count=0;return values.map(v=>{
      if(!finite(v))return null;
      if(prev===null){sum+=v;count++;if(count<n)return null;prev=sum/n;}
      else prev+=(v-prev)*2/(n+1);
      return prev;
    });
  }
  function rsi(values,n=14){
    let gain=0,loss=0;
    return values.map((v,i)=>{
      if(!i)return null;
      const d=v-values[i-1],up=Math.max(d,0),down=Math.max(-d,0);
      if(i<=n){gain+=up/n;loss+=down/n;if(i<n)return null;}
      else{gain=(gain*(n-1)+up)/n;loss=(loss*(n-1)+down)/n;}
      return loss===0?gain===0?50:100:100-100/(1+gain/loss);
    });
  }
  function indicators(input){
    const rows=prices(input),v=rows.map(r=>r.close);
    const series={};for(const n of periods)series["sma"+n]=sma(v,n);
    for(const n of [20,50])series["ema"+n]=ema(v,n);
    const fast=ema(v,12),slow=ema(v,26);
    series.macd=fast.map((f,i)=>f==null||slow[i]==null?null:f-slow[i]);
    series.signal=ema(series.macd,9);series.rsi=rsi(v);
    return rows.map((r,i)=>({...r,...Object.fromEntries(Object.entries(series).map(([k,a])=>[k,a[i]])),histogram:series.signal[i]==null?null:series.macd[i]-series.signal[i]}));
  }
  function key(exchange,isin){const k=exchange+"|"+String(isin).trim().toUpperCase();if(!K.test(k))throw Error("Choose NSE/BSE and enter a 12-character Indian ISIN.");return k;}
  function optionalPrice(x){if(x==null||x==="")return null;if(!finite(x)||x<=0||x>1e12)throw Error("Manual price must be positive.");return x;}
  function workspace(raw){
    if(!raw||raw.version!==1||!Array.isArray(raw.watch)||!Array.isArray(raw.holdings)||raw.watch.length>10||raw.holdings.length>10)throw Error("Invalid watchlist/portfolio file.");
    function common(r,seen){
      if(!r||typeof r.key!=="string"||!K.test(r.key)||seen.has(r.key))throw Error("Invalid or duplicate instrument.");
      seen.add(r.key);
      if(typeof r.label!=="string"||r.label.length>100)throw Error("Invalid display label.");
      return {key:r.key,label:r.label.trim()};
    }
    const w=new Set(),h=new Set();
    const watch=raw.watch.map(r=>common(r,w));
    const holdings=raw.holdings.map(r=>{
      const c=common(r,h);
      if(!Number.isSafeInteger(r.quantity)||r.quantity<=0||r.quantity>1e9||!finite(r.average_cost)||r.average_cost<0||r.average_cost>1e12)throw Error("Quantity must be a positive whole share count and average cost non-negative.");
      return {...c,quantity:r.quantity,average_cost:r.average_cost,manual_price:optionalPrice(r.manual_price)};
    });
    if(new Set([...w,...h]).size>10)throw Error("Limit: ten distinct instruments across watchlist and portfolio.");
    return {version:1,watch,holdings};
  }
  function portfolio(data,quotes=null){
    const {holdings}=workspace(data);
    const seen=new Set(),map=new Map();
    if(quotes!==null){
      if(!Array.isArray(quotes))throw Error("Invalid snapshot.");
      for(const q of quotes){
        if(!q||typeof q.key!=="string"||seen.has(q.key))throw Error("Duplicate/invalid quote identity.");
        seen.add(q.key);map.set(q.key,q);
      }
    }
    const rows=holdings.map(h=>{
      const q=map.get(h.key),price=quotes===null?h.manual_price:finite(q?.price)&&q.price>0&&q.price<=1e12?q.price:null;
      const cost=h.quantity*h.average_cost,value=price===null?null:h.quantity*price;
      const profit=value===null?null:value-cost;
      return {...h,price,cost,value,profit,return_pct:profit===null||cost<=0?null:profit/cost*100,source:quotes===null?(price===null?"Missing":"Manual"):(q?.state||"Unavailable"),last_trade:quotes===null?null:q?.last_trade||null};
    });
    const marked=rows.filter(r=>r.value!==null);
    const sum=(a,k)=>a.reduce((s,r)=>s+r[k],0);
    return {rows,cost:sum(rows,"cost"),marked_cost:sum(marked,"cost"),marked_value:marked.length?sum(marked,"value"):null,marked_profit:marked.length?sum(marked,"profit"):null,covered:marked.length,total:rows.length};
  }
  return {prices,parseCloses,sma,ema,rsi,indicators,key,workspace,portfolio};
});