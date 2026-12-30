"use strict";
const F=globalThis.Fundamentals,$=id=>document.getElementById(id);
const sample="year,revenue,ebit,net_profit,cfo,capex,assets,equity,debt,cash,current_assets,current_liabilities,shares,fcff,source\n2023,1000,160,100,130,50,900,500,260,80,350,210,50,75,Synthetic example FY23\n2024,1160,190,120,155,58,1010,570,270,100,390,230,50,92,Synthetic example FY24\n2025,1350,230,145,180,65,1200,670,290,120,440,250,52,110,Synthetic example FY25\n2026,1520,270,170,210,80,1360,790,300,145,500,270,52,130,Synthetic example FY26";
const metrics=[["revenue","Revenue","number"],["net_profit","Net profit","number"],["ebit","EBIT","number"],["cfo","Operating cash flow","number"],["capex","Capital expenditure","number"],["assets","Total assets","number"],["equity","Equity","number"],["debt","Debt","number"],["cash","Cash","number"],["current_assets","Current assets","number"],["current_liabilities","Current liabilities","number"],["shares","Shares outstanding (Cr)","number"],["fcff","FCFF (input)","number"],["revenue_growth","Revenue growth","%"],["ebit_margin","EBIT margin","%"],["net_margin","Net margin","%"],["roe","ROE (avg equity)","%"],["roa","ROA (avg assets)","%"],["debt_equity","Debt / equity","x"],["current_ratio","Current ratio","x"],["cash_conversion","CFO / net profit","x"],["free_cash_flow","CFO less capex","number"],["eps","EPS proxy (₹)","number"],["net_debt","Net debt","number"],["dilution","Raw share count change","%"],["share_adjustment_factor","Verified split / bonus factor","x"],["adjusted_prior_shares","Adjusted prior shares (Cr)","number"],["adjusted_share_change","Adjusted share count change","%"],["debt_growth","Debt growth","%"],["accrual_proxy","(Profit − CFO) / avg assets","%"],["cash_conversion_3yr","3-year CFO / net profit","x"],["margin_change","EBIT margin change (pp)","pp"],["source","Source","text"]];
let data=[];
const fmt=(v,t="number")=>v===null||v===undefined?"—":t==="text"?v:new Intl.NumberFormat("en-IN",{maximumFractionDigits:2,minimumFractionDigits:t==="number"?0:1}).format((t==="%"||t==="pp")?v*100:v)+(t==="%"?"%":t==="pp"?" pp":t==="x"?"x":"");
function el(tag,text,cls){const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e}
function fillTable(table,heads,rows){table.replaceChildren();const th=el("thead"),hr=el("tr");heads.forEach(x=>hr.append(el("th",x)));th.append(hr);table.append(th);const b=el("tbody");for(const vals of rows){const r=el("tr");vals.forEach((x,i)=>r.append(el(i?"td":"th",x)));b.append(r)}table.append(b)}
function draw(){
 const latest=data.at(-1);
 $("cards").replaceChildren();
 for(const [label,v,t] of [["Revenue",latest.revenue,"number"],["Revenue growth",latest.revenue_growth,"%"],["Net margin",latest.net_margin,"%"],["Debt / equity",latest.debt_equity,"x"]]){
  const c=el("div",undefined,"metric");c.append(el("small",label),el("strong",fmt(v,t)),el("small","FY"+latest.year+(label==="Revenue"?" · ₹ Cr":"")));$("cards").append(c)
 }
 $("chart").replaceChildren();const geometry=F.chartGeometry(data);
 for(const [i,r] of data.entries()){
  const group=el("div",undefined,"bar-group"),bars=el("div",undefined,"bars");
  const axis=el("div",undefined,"zero-line");axis.style.top=geometry.zero+"%";bars.append(axis);
  for(const k of ["revenue","net_profit"]){
   const g=geometry.groups[i][k],b=el("div",g.missing?"—":undefined,"bar"+(k==="net_profit"?" profit":"")+(g.missing?" missing":r[k]<0?" negative":"")+(r[k]===0?" zero-marker":""));
   b.style.top=g.top+"%";b.style.height=g.height+"%";
   b.setAttribute("role","img");b.setAttribute("aria-label","FY"+r.year+" "+(k==="net_profit"?"Net profit":"Revenue")+": "+(g.missing?"Missing":fmt(r[k])+" crore"));b.title=b.getAttribute("aria-label");bars.append(b)
  }
  group.append(bars,el("small",r.year));$("chart").append(group);
 }
 $("chart-range").textContent="Scale: ₹"+fmt(geometry.low)+" to ₹"+fmt(geometry.high)+" Cr · zero line shown · — = missing";
 const flags=$("flags");flags.replaceChildren();for(const r of data.slice().reverse())for(const flag of r.flags)flags.append(el("li","FY"+r.year+": "+flag));if(!flags.children.length)flags.append(el("li","No configured screening thresholds triggered. Verify the original financial statements."));
 fillTable($("history"),["Metric",...data.map(r=>"FY"+r.year)],metrics.map(([k,l,t])=>[l,...data.map(r=>fmt(r[k],t))]));
 const sourceRows=[];
 for(const r of data)for(const k of F.numeric){if(r[k+"_source"])sourceRows.push(["FY"+r.year,metrics.find(x=>x[0]===k)?.[1]??k,fmt(r[k]),r[k+"_source"]]);}
 fillTable($("sources"),["Year","Metric","Value","Source / page"],sourceRows);
 $("sources-empty").hidden=sourceRows.length>0;
 for(const k of ["fcff","debt","cash","shares"])$(k).value=latest[k]??"";
 calculate();calculateScenarios();window.dispatchEvent(new CustomEvent('bharat-financial-chart',{detail:data}));
}
function load(csv,status){const next=F.analyze(F.parseCSV(csv));data=next;$("data-status").textContent=status;$("message").textContent="";draw();resetGovernance();window.dispatchEvent(new Event('bharat-dataset-changed'));}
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
const scenarios=[["bear","Bear",5,14,3],["base","Base",10,12,4],["bull","Bull",15,11,4]];
let scenarioResults=[];
const scenarioInputs=$("scenario-inputs");
for(const [key,name,growth,discount,terminal] of scenarios){
 const card=el("div",undefined,"scenario-input");card.append(el("h3",name));
 for(const [k,label,val] of [["growth","Growth (%)",growth],["discount","WACC (%)",discount],["terminal","Terminal growth (%)",terminal]]){
  const l=el("label",label),input=el("input");input.type="number";input.step="any";input.value=val;input.id=key+"-"+k;input.setAttribute("aria-label",name+" "+label);l.append(input);card.append(l);
 }
 scenarioInputs.append(card);
}
const readNumber=id=>$(id).value.trim()===""?NaN:Number($(id).value);
function calculateScenarios(){
 const shared=Object.fromEntries(["fcff","years","debt","cash","shares"].map(k=>[k,readNumber(k)]));
 scenarioResults=F.compareScenarios(shared,scenarios.map(([key,name])=>({name,...Object.fromEntries(["growth","discount","terminal"].map(k=>[k,readNumber(key+"-"+k)/100]))})));
 fillTable($("scenario-results"),["Scenario","Growth","WACC","Terminal growth","Value / share (₹)","Terminal share","Status"],scenarioResults.map(({name,assumptions:a,result:r,error})=>[name,fmt(Number.isFinite(a.growth)?a.growth:null,"%"),fmt(Number.isFinite(a.discount)?a.discount:null,"%"),fmt(Number.isFinite(a.terminal)?a.terminal:null,"%"),fmt(r?.perShare),fmt(r?.terminalWeight,"%"),error??"Calculated"]));
 $("scenario-results").querySelectorAll("tbody tr").forEach((row,i)=>{if(scenarioResults[i].error)row.classList.add("scenario-error")});
 $("scenario-export").disabled=false;
}
function invalidateScenarios(){scenarioResults=[];$("scenario-results").replaceChildren();$("scenario-export").disabled=true;}
$("scenario-form").onsubmit=e=>{e.preventDefault();calculateScenarios()};
$("scenario-form").oninput=invalidateScenarios;
$("scenario-export").onclick=()=>download("valuation-scenarios.csv",F.csv(scenarioResults.map(({name,assumptions:a,result:r,error})=>({company:$("company").value,scenario:name,...Object.fromEntries(Object.entries(a).map(([k,v])=>[k,Number.isFinite(v)?v:null])),enterprise:r?.enterprise,equity:r?.equity,value_per_share:r?.perShare,terminal_weight:r?.terminalWeight,status:error??"Calculated"})),["company","scenario","fcff","years","debt","cash","shares","growth","discount","terminal","enterprise","equity","value_per_share","terminal_weight","status"]));
const governanceRows=[];
for(const [key,name] of F.governanceTopics){
 const card=el("div",undefined,"governance-item"),title=el("h3",name),statusLabel=el("label","Status"),status=el("select"),sourceLabel=el("label","Source reference"),source=el("input"),noteLabel=el("label","Review note"),note=el("textarea");
 status.setAttribute("aria-label",name+" status");source.setAttribute("aria-label",name+" source");note.setAttribute("aria-label",name+" review note");
 for(const label of F.governanceStatuses){const option=el("option",label);option.value=label;status.append(option);}
 source.placeholder="Report page, filing or URL";note.placeholder="Document what was checked and why";note.rows=2;
 statusLabel.append(status);sourceLabel.append(source);noteLabel.append(note);card.append(title,statusLabel,sourceLabel,noteLabel);$("governance-items").append(card);governanceRows.push({key,status,source,note});
}
function resetGovernance(){
 for(const r of governanceRows){r.status.value=F.governanceStatuses[0];r.source.value="";r.note.value="";}
 $("governance-period").value="FY"+data.at(-1)?.year;$("governance-message").textContent="";
}
$("governance-form").onsubmit=e=>{
 e.preventDefault();
 try{
  const period=$("governance-period").value.trim();if(!period)throw Error("Specify a review period.");
  const reviewed=F.validateGovernance(governanceRows.map(r=>({topic:r.key,status:r.status.value,source:r.source.value,note:r.note.value})));
  download("governance-review.csv",F.csv(reviewed.map(r=>({company:$("company").value,period,...r})),["company","period","topic","status","source","note"]));
  $("governance-message").textContent="Governance review CSV prepared. Retain it with your research files.";
 }catch(e){$("governance-message").textContent=e.message;}
};
function download(name,text){const a=el("a");a.href=URL.createObjectURL(new Blob([text],{type:"text/csv;charset=utf-8"}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$("sample").onclick=()=>{$("company").value="Fictional Industries";load(sample,"Fictional sample data")};
$("import").onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>2_000_000)throw Error("CSV must be under 2 MB");load(await file.text(),"Imported · verify sources");$("company").value=file.name.replace(/\.csv$/i,"")}catch(err){$("message").textContent=err.message+"; previous data retained."}finally{e.target.value=""}};
$("template").onclick=()=>download("financial-template.csv",F.fields.join(",")+"\r\n2026"+",".repeat(F.fields.length-1));
$("export").onclick=()=>download("fundamental-analysis.csv",F.csv(data.map(r=>({...r,company:$("company").value})),["company","year",...metrics.map(m=>m[0]),...F.sourceFields,"flags"]));
$("print").onclick=()=>window.print();
$("dcf-form").onsubmit=e=>{e.preventDefault();calculate();calculateScenarios()};
$("dcf-form").oninput=()=>{$("valuation").replaceChildren(el("p","Assumptions changed. Calculate valuation to refresh."));$("sensitivity").replaceChildren();invalidateScenarios()};
load(sample,"Fictional sample data");
