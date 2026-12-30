(function(root,factory){
  const api=factory(); if(typeof module==="object"&&module.exports)module.exports=api;else root.BharatResearch=api;
})(globalThis,()=>{
  "use strict";
  const list=x=>Array.isArray(x)?x:[];
  const valid=x=>typeof x==="number"&&Number.isFinite(x);
  const scalar=x=>typeof x==="string"||valid(x)?x:null;
  function statementRows(d,kind,basis){
    if(!d||d.type!==basis||d.time_period!=="yearly"||d.units_in!=="crore")throw Error("Statement basis, period or units not confirmed.");
    const rows=[];
    let categories=kind==="income-statement"?d.income_statement:kind==="cash-flow"?d.cash_flow:[];
    for(const x of list(categories))for(const h of list(x.history))if(typeof h.period==="string")rows.push({section:"Summary",item:scalar(x.category),period:h.period,value:valid(h.value)?h.value:null});
    if(kind==="balance-sheet")for(const h of list(d.history))if(typeof h.period==="string"){
      for(const [k,n] of [["total_asset","Total assets"],["total_liability","Total liabilities"]])rows.push({section:"Summary",item:n,period:h.period,value:valid(h[k])?h[k]:null});
    }
    for(const x of list(d.full_statement))for(const h of list(x.history))if(typeof h.period==="string")rows.push({section:"Detailed",item:scalar(x.particular),period:h.period,value:valid(h.value)?h.value:null});
    return rows;
  }
  function reviewedRows(snapshots,basis,isin){
    const out=new Map(),seen=new Set();
    for(const s of snapshots){
      if(s.isin!==isin)throw Error("Statement ISIN mismatch.");
      for(const r of statementRows(s.data,s.kind,basis)){
        if(!valid(r.value)||!/^Mar \d{4}$/.test(r.period))continue;
        const key=r.section==="Summary"?({
          "income-statement:revenue":"revenue","income-statement:net_profit":"net_profit","cash-flow:operating":"cfo","balance-sheet:Total assets":"assets"
        })[s.kind+":"+r.item]:s.kind==="balance-sheet"?({"Current Assets":"current_assets","Current Liabilities":"current_liabilities"})[r.item]:null;
        if(typeof key!=="string"||!["revenue","net_profit","cfo","assets","current_assets","current_liabilities"].includes(key))continue;
        const year=Number(r.period.slice(-4)), unique=year+":"+key;
        if(seen.has(unique))throw Error("Duplicate mapped statement metric: "+unique);
        seen.add(unique);
        const row=out.get(year)||{year};
        row[key]=r.value;
        row[key+"_source"]="Upstox "+s.kind+"; "+isin+"; "+basis+"; "+r.period+"; "+r.item+"; retrieved "+s.retrieved_at+"; verify filing";
        out.set(year,row);
      }
    }
    return [...out.values()].sort((a,b)=>a.year-b.year);
  }
  function holdings(d){
    return list(d).flatMap(x=>list(x.history).filter(h=>typeof h.period==="string"&&valid(h.value)&&h.value>=0&&h.value<=100).map(h=>[scalar(x.category),h.period,h.value]));
  }
  function actions(d){
    return list(d).map(x=>[scalar(x.name),scalar(x.expiry_date),scalar(x.amount),scalar(x.ratio),list(x.event_details).filter(y=>scalar(y.name)!=null&&scalar(y.value)!=null).map(y=>y.name+": "+y.value).join("; ")]);
  }
  function candles(d){
    const found=new Map();
    for(const c of list(d?.candles)){
      if(!Array.isArray(c)||typeof c[0]!=="string"||! /^\d{4}-\d{2}-\d{2}T/.test(c[0])||!Number.isFinite(Date.parse(c[0])))continue;
      if(!c.slice(1,5).every(v=>valid(v)&&v>0)||c.length<5||c[2]<Math.max(c[1],c[3],c[4])||c[3]>Math.min(c[1],c[2],c[4]))continue;
      const day=c[0].slice(0,10);
      if(found.has(day))throw Error("Duplicate daily candle.");
      found.set(day,{date:day,open:c[1],high:c[2],low:c[3],close:c[4],volume:valid(c[5])&&c[5]>=0?c[5]:null});
    }
    return [...found.values()].sort((a,b)=>a.date.localeCompare(b.date));
  }
  function ratio(d,name,percent=false){
    const rows=list(d).filter(x=>x.name===name);if(rows.length!==1)return null;
    const v=rows[0].company_value;
    if(typeof v!=="string"||!(percent?/^[+-]?\d+(?:\.\d+)?%$/:/^[+-]?\d+(?:\.\d+)?$/).test(v.trim()))return null;
    const n=Number(v.trim().replace(/%$/,""));return valid(n)?n:null;
  }
  function screen(d,maxPE,minROE){
    const pe=ratio(d,"P/E"),roe=ratio(d,"ROE",true),roce=ratio(d,"ROCE",true);
    return {pe,roe,roce,status:pe===null||roe===null?"Missing data":pe>0&&pe<=maxPE&&roe>=minROE?"Matches filters":"Does not match"};
  }
  function valueComparison(value,price){
    if(!valid(value)||!valid(price)||price<=0)throw Error("Valid model value and positive market price required.");
    return {value,price,difference:value-price,relative:(value/price-1)*100};
  }
  return {statementRows,reviewedRows,holdings,actions,candles,ratio,screen,valueComparison};
});