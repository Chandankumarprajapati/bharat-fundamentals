(function(root, factory) {
  const api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.Fundamentals = api;
})(globalThis, function() {
  "use strict";
  const numeric = ["revenue","ebit","net_profit","cfo","capex","assets","equity","debt","cash","current_assets","current_liabilities","shares","fcff","share_adjustment_factor"];
  const sourceFields = numeric.map(k=>k+"_source");
  const fields = ["year",...numeric,"source",...sourceFields];
  function parseCSV(input) {
    const rows=[]; let row=[], cell="", quoted=false;
    const str=input.replace(/^\uFEFF/,"");
    for(let i=0;i<str.length;i++){
      const c=str[i];
      if(c==='"'){if(quoted&&str[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
      else if(c===","&&!quoted){row.push(cell);cell="";}
      else if((c==="\n"||c==="\r")&&!quoted){if(c==="\r"&&str[i+1]==="\n")i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell="";}
      else cell+=c;
    }
    if(quoted) throw Error("Unclosed CSV quote");
    row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
    if(rows.length<2)throw Error("CSV needs a header and at least one row");
    const header=rows.shift().map(x=>x.trim());
    if(new Set(header).size!==header.length)throw Error("Duplicate headers");
    if(!header.includes("year"))throw Error("Missing year column");
    return validate(rows.map((r,i)=>{
      if(r.length!==header.length)throw Error("Wrong number of columns in row "+(i+2));
      return Object.fromEntries(header.map((h,j)=>[h,r[j].trim()]));
    }));
  }
  function validate(rows){
    if(!Array.isArray(rows)||!rows.length)throw Error("No financial periods");
    const seen=new Set();
    return rows.map(row=>{
      const year=Number(row.year);if(!Number.isInteger(year)||year<1900||year>2200||seen.has(year))throw Error("Invalid or duplicate fiscal year");
      seen.add(year);const out={year,source:String(row.source??"").trim()};
      for(const k of sourceFields)out[k]=String(row[k]??"").trim();
      for(const k of numeric){
        const v=row[k];out[k]=v===undefined||v===null||String(v).trim()===""?null:Number(v);
        if(out[k]!==null&&!Number.isFinite(out[k]))throw Error(year+": invalid "+k);
      }
      for(const k of ["revenue","capex","assets","debt","cash","current_assets","current_liabilities","shares"]){
        if(out[k]!==null&&out[k]<0)throw Error(year+": "+k+" cannot be negative");
      }
      if(out.shares===0)throw Error(year+": shares must be positive");
      if(out.share_adjustment_factor!==null && out.share_adjustment_factor<=0)throw Error(year+": share_adjustment_factor must be positive");
      return out;
    }).sort((a,b)=>a.year-b.year);
  }
  const ratio=(a,b)=>a===null||b===null||b<=0?null:a/b;
  const diff=(a,b)=>a===null||b===null?null:a-b;
  const avg=(a,b)=>a===null||b===null?null:(a+b)/2;
  function analyze(rows){
    rows=validate(rows);
    return rows.map((r,i)=>{
      const p=rows[i-1]?.year===r.year-1?rows[i-1]:null;
      const p2=p&&rows[i-2]?.year===r.year-2?rows[i-2]:null;
      const verifiedFactor=r.share_adjustment_factor!==null&&r.share_adjustment_factor_source!=="";
      const priorAdjusted=p&&p.shares!==null&&verifiedFactor?p.shares*r.share_adjustment_factor:null;
      const completeThree=p&&p2&&[r,p,p2].every(x=>x.net_profit!==null&&x.cfo!==null);
      const m={
        revenue_growth:p?ratio(diff(r.revenue,p.revenue),p.revenue):null,
        ebit_margin:ratio(r.ebit,r.revenue),net_margin:ratio(r.net_profit,r.revenue),
        roe:p?ratio(r.net_profit,avg(r.equity,p.equity)):null,
        roa:p?ratio(r.net_profit,avg(r.assets,p.assets)):null,
        debt_equity:ratio(r.debt,r.equity),current_ratio:ratio(r.current_assets,r.current_liabilities),
        cash_conversion:ratio(r.cfo,r.net_profit),free_cash_flow:diff(r.cfo,r.capex),
        eps:ratio(r.net_profit,r.shares),net_debt:diff(r.debt,r.cash),
        dilution:p?ratio(diff(r.shares,p.shares),p.shares):null,
        adjusted_share_change:ratio(diff(r.shares,priorAdjusted),priorAdjusted),
        adjusted_prior_shares:priorAdjusted,
        debt_growth:p?ratio(diff(r.debt,p.debt),p.debt):null,
        accrual_proxy:p?ratio(diff(r.net_profit,r.cfo),avg(r.assets,p.assets)):null,
        cash_conversion_3yr:completeThree?ratio(r.cfo+p.cfo+p2.cfo,r.net_profit+p.net_profit+p2.net_profit):null,
        margin_change:p?diff(ratio(r.ebit,r.revenue),ratio(p.ebit,p.revenue)):null
      };
      const flags=[];
      if(r.net_profit>0&&r.cfo!==null&&r.cfo<0)flags.push("Positive profit but negative operating cash flow");
      if(m.debt_equity!==null&&m.debt_equity>2)flags.push("Debt/equity exceeds 2x");
      if(r.equity!==null&&r.equity<=0)flags.push("Non-positive equity");
      if(m.current_ratio!==null&&m.current_ratio<1)flags.push("Current ratio below 1");
      if(m.adjusted_share_change!==null&&m.adjusted_share_change>.05)flags.push("Corporate-action-adjusted share count increased by more than 5% (review share issuance)");
      else if(m.adjusted_share_change===null&&m.dilution!==null&&m.dilution>.05)flags.push("Share count increased by more than 5% (check splits and issues; adjusted change unavailable)");
      if(r.share_adjustment_factor!==null&&!verifiedFactor)flags.push("Corporate-action multiplier has no specific source; adjusted share change unavailable");
      if(m.accrual_proxy!==null&&m.accrual_proxy>.10)flags.push("Profit less operating cash flow exceeds 10% of average assets");
      if(m.cash_conversion_3yr!==null&&m.cash_conversion_3yr<.8)flags.push("Three-year operating cash flow / aggregate profit below 0.8x");
      if(m.margin_change!==null&&m.margin_change<-.05)flags.push("EBIT margin declined by more than 5 percentage points");
      if(p&&m.free_cash_flow!==null&&m.free_cash_flow<0&&p.cfo!==null&&p.capex!==null&&p.cfo-p.capex<0)flags.push("CFO less capex negative for two consecutive years");
      if(p&&r.debt!==null&&p.debt!==null&&r.cash!==null&&p.cash!==null&&r.debt>p.debt&&r.cash<p.cash)flags.push("Debt increased while cash declined");
      if(!r.source && numeric.some(k=>r[k]!==null&&!r[k+"_source"]))flags.push("One or more reported inputs have no source reference");
      return {...r,...m,flags};
    });
  }
  function dcf({fcff, growth, discount, terminal, years, debt, cash, shares}){
    for(const [k,v] of Object.entries({fcff,growth,discount,terminal,years,debt,cash,shares}))
      if(typeof v!=="number"||!Number.isFinite(v))throw Error("Missing or invalid "+k);
    if(fcff<=0||shares<=0||debt<0||cash<0||growth<=-1||terminal<=-1||discount<=0||discount<=terminal||!Number.isInteger(years)||years<1||years>20)
      throw Error("Use positive FCFF/shares, non-negative debt/cash, 1–20 years and discount rate greater than terminal growth.");
    let cf=fcff,pv=0;const forecast=[];
    for(let t=1;t<=years;t++){cf*=1+growth;const discounted=cf/(1+discount)**t;pv+=discounted;forecast.push({year:t,fcff:cf,pv:discounted});}
    const terminalValue=cf*(1+terminal)/(discount-terminal);
    const pvTerminal=terminalValue/(1+discount)**years;
    const enterprise=pv+pvTerminal, equity=enterprise-debt+cash, perShare=equity/shares;
    if(!Number.isFinite(perShare))throw Error("Assumptions produce an unrepresentable value");
    return {forecast,enterprise,equity,perShare,pvTerminal,terminalWeight:pvTerminal/enterprise};
  }
  // Signed bar geometry. Scale positive and negative values about a shared zero.
  function chartGeometry(rows){
    const values=rows.flatMap(r=>[r.revenue,r.net_profit]).filter(v=>typeof v==="number"&&Number.isFinite(v));
    const high=Math.max(0,...values),low=Math.min(0,...values);
    // A zero-only data set keeps the zero line visible.
    const span=high-low||1,zero=high/span*100;
    const bar=v=>v==null?{missing:true,top:zero,height:0}:
      {missing:false,top:(high-Math.max(v,0))/span*100,height:Math.abs(v)/span*100};
    return {zero,high,low,groups:rows.map(r=>({year:r.year,revenue:bar(r.revenue),net_profit:bar(r.net_profit)}))};
  }
  function compareScenarios(shared,scenarios){
    return scenarios.map(({name,growth,discount,terminal})=>{
      const assumptions={...shared,growth,discount,terminal};
      try{return {name,assumptions,result:dcf(assumptions),error:null};}
      catch(e){return {name,assumptions,result:null,error:e.message};}
    });
  }
  const governanceTopics=[
    ["ownership","Promoter ownership, pledging and encumbrances"],
    ["audit","Auditor opinions, qualifications and changes"],
    ["related","Related-party transactions and conflicts"],
    ["allocation","Capital allocation and stated guidance"],
    ["board","Board independence, committees and remuneration"],
    ["disclosures","Regulatory disclosures and contingent liabilities"]
  ];
  const governanceStatuses=["Not reviewed","Reviewed – no concern noted","Concern to investigate","Not applicable"];
  function validateGovernance(rows){
    if(!Array.isArray(rows))throw Error("Missing governance review");
    const names=Object.fromEntries(governanceTopics);const seen=new Set();
    return rows.map(r=>{
      const topic=String(r.topic??"");const status=String(r.status??"");
      if(!Object.hasOwn(names,topic)||seen.has(topic)||!governanceStatuses.includes(status))throw Error("Invalid or duplicate governance item");
      seen.add(topic);
      const source=String(r.source??"").trim(),note=String(r.note??"").trim();
      if(status!=="Not reviewed"&&(!source||!note))throw Error(names[topic]+": add a source reference and review note before marking reviewed");
      return {topic:names[topic],status,source,note};
    });
  }
  function csv(rows,columns){
    const escape=v=>'"'+String(v??"").replace(/"/g,'""')+'"';
    // Prevent formula execution when spreadsheets open untrusted text fields.
    const safe=v=>typeof v==="string"&&/^[\s]*[=+@\-\t\r]/.test(v)?"'"+v:v;
    return [columns.map(escape).join(","),...rows.map(r=>columns.map(k=>escape(safe(Array.isArray(r[k])?r[k].join("; "):r[k]))).join(","))].join("\r\n");
  }
  return {fields,numeric,sourceFields,parseCSV,validate,analyze,dcf,chartGeometry,compareScenarios,governanceTopics,governanceStatuses,validateGovernance,csv};
});
