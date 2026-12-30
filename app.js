"use strict";
const F=globalThis.Fundamentals,$=id=>document.getElementById(id);
const sample="year,revenue,ebit,net_profit,cfo,capex,assets,equity,debt,cash,current_assets,current_liabilities,shares,fcff,source\n2023,1000,160,100,130,50,900,500,260,80,350,210,50,75,Synthetic example FY23\n2024,1160,190,120,155,58,1010,570,270,100,390,230,50,92,Synthetic example FY24\n2025,1350,230,145,180,65,1200,670,290,120,440,250,52,110,Synthetic example FY25\n2026,1520,270,170,210,80,1360,790,300,145,500,270,52,130,Synthetic example FY26";
const metrics=[["revenue","Revenue","number"],["net_profit","Net profit","number"],["ebit","EBIT","number"],["cfo","Operating cash flow","number"],["capex","Capital expenditure","number"],["assets","Total assets","number"],["equity","Equity","number"],["debt","Debt","number"],["cash","Cash","number"],["current_assets","Current assets","number"],["current_liabilities","Current liabilities","number"],["shares","Shares outstanding (Cr)","number"],["fcff","FCFF (input)","number"],["revenue_growth","Revenue growth","%"],["ebit_margin","EBIT margin","%"],["net_margin","Net margin","%"],["roe","ROE (avg equity)","%"],["roa","ROA (avg assets)","%"],["debt_equity","Debt / equity","x"],["current_ratio","Current ratio","x"],["cash_conversion","CFO / net profit","x"],["free_cash_flow","CFO less capex","number"],["eps","EPS proxy (₹)","number"],["net_debt","Net debt","number"],["dilution","Share count change","%"],["source","Source","text"]];
let data=[];
const fmt=(v,t="number")=>v===null||v===undefined?"—":t==="text"?v:new Intl.NumberFormat("en-IN",{maximumFractionDigits:2,minimumFractionDigits:t==="number"?0:1}).format(t==="%"?v*100:v)+(t==="%"?"%":t==="x"?"x":"");
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function fillTable(table,heads,rows){table.replaceChildren();const th=el("thead"),hr=el("tr");heads.forEach(x=>hr.append(el("th",x)));th.append(hr);table.append(th);const b=el("tbody");for(const vals of rows){const r=el("tr");vals.forEach((x,i)=>r.append(el(i?"td":"th",x)));b.append(r)}table.append(b)}
function draw(){
 const latest=data.at(-1);
 $("cards").replaceChildren();
 for(const [label,v,t] of [["Revenue",latest.revenue,"number"],["Revenue growth",latest.revenue_growth,"%"],["Net margin",latest.net_margin,"%"],["Debt / equity",latest.debt_equity,"x"]]){
  const c=el("div",undefined,"metric");c.append(el("small",label),el("strong",fmt(v,t)),el("small","FY"+latest.year+(label==="Revenue"?" · ₹ Cr":"")));$("cards").append(c)
 }
 $("chart").replaceChildren();const max=Math.max(1,...data.flatMap(r=>[r.revenue??0,r.net_profit??0]));
 for(const r of data){const group=el("div",undefined,"bar-group"),bars=el("div",undefined,"bars");for(const k of ["revenue","net_profit"]){const b=el("div",undefined,"bar"+(k==="net_profit"?" profit":""));b.style.height=Math.max(0,(r[k]??0)/max*100)+"%";b.title=k+": "+fmt(r[k]);bars.append(b)}group.append(bars,el("small",r.year));$("chart").append(group)}
 if(data.some(r=>r.net_profit<0))$("chart").title="Negative profit not shown in bar chart; see financial history.";else $("chart").removeAttribute("title");
 const flags=$("flags");flags.replaceChildren();for(const r of data.slice().reverse())for(const flag of r.flags)flags.append(el("li","FY"+r.year+": "+flag));if(!flags.children.length)flags.append(el("li","No configured screening thresholds triggered. Verify the original financial statements."));
 fillTable($("history"),["Metric",...data.map(r=>"FY"+r.year)],metrics.map(([k,l,t])=>[l,...data.map(r=>fmt(r[k],t))]));
 for(const k of ["fcff","debt","cash","shares"])$(k).value=latest[k]??"";
 calculate();
}
function load(csv,status){data=F.analyze(F.parseCSV(csv));$("data-status").textContent=status;$("message").textContent="";draw()}
function calculate(){
 const v=$("valuation");v.replaceChildren();$("sensitivity").replaceChildren();
 try{
 const assumptions=Object.fromEntries(["fcff","growth","discount","terminal","years","debt","cash","shares"].map(k=>[k,$(k).value.trim()===""?NaN:Number($(k).value)]));
 for(const k of ["growth","discount","terminal"])assumptions[k]/=100;
 const r=F.dcf(assumptions);v.append(el("small","Illustrative equity value per share"),el("div","₹ "+fmt(r.perShare),"value"),el("p","Enterprise value: ₹"+fmt(r.enterprise)+" Cr"),el("p","Equity value: ₹"+fmt(r.equity)+" Cr"),el("p","Terminal value share: "+fmt(r.terminalWeight,"%")),el("small","FCFF model uses user-supplied unlevered cash flow; verify assumptions."));
 const rates=[-2,-1,0,1,2].map(x=>assumptions.discount+x/100),terms=[-2,-1,0,1,2].map(x=>assumptions.terminal+x/100);
 fillTable($("sensitivity"),["WACC / terminal",...terms.map(x=>fmt(x,"%"))],rates.map(discount=>[fmt(discount,"%"),...terms.map(terminal=>{try{return fmt(F.dcf({...assumptions,discount,terminal}).perShare)}catch{return "—"}})]));
 $("sensitivity").querySelector("tbody").rows[2].cells[3].className="mid";
 }catch(e){v.append(el("strong","Valuation unavailable"),el("p",e.message));}
}
function download(name,text){const a=el("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$("sample").onclick=()=>{$("company").value="Fictional Industries";load(sample,"Fictional sample data")};
$("import").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>2_000_000)throw Error("CSV must be under 2 MB");load(await file.text(),"Imported · verify sources");$("company").value=file.name.replace(/\.csv$/i,"")}catch(err){$("message").textContent=err.message+"; previous data retained."}finally{e.target.value=""}};
$("template").onclick=()=>download("financial-template.csv",F.fields.join(",")+"\r\n2026,,,,,,,,,,,,,,");
$("export").onclick=()=>download("fundamental-analysis.csv",F.csv(data.map(r=>({...r,company:$("company").value})),["company","year",...metrics.map(m=>m[0]),"flags"]));
$("print").onclick=()=>window.print();
$("dcf-form").onsubmit=e=>{e.preventDefault();calculate()};
$("dcf-form").oninput=()=>{$("valuation").replaceChildren(el("p","Assumptions changed. Calculate valuation to refresh."));$("sensitivity").replaceChildren()};
load(sample,"Fictional sample data");
