const test=require("node:test"),assert=require("node:assert/strict");
const R=require("../research_engine.js");
const base={type:"consolidated",time_period:"yearly",units_in:"crore"};
const s={isin:"INE002A01018",kind:"income-statement",retrieved_at:"2026-12-30T10:00:00Z",data:{...base,income_statement:[{category:"revenue",history:[{period:"Mar 2026",value:400},{period:"Dec 2025",value:99}]},{category:"operating_profit",history:[{period:"Mar 2026",value:50}]}]}};
test("statement review maps only documented fields and March years",()=>{
 const rows=R.reviewedRows([s],"consolidated",s.isin);
 assert.equal(rows.length,1);assert.equal(rows[0].revenue,400);assert.equal(rows[0].ebit,undefined);assert.match(rows[0].revenue_source,/Upstox.*Mar 2026/);
 assert.throws(()=>R.reviewedRows([s,s],"consolidated",s.isin),/Duplicate/);
 assert.throws(()=>R.reviewedRows([s],"standalone",s.isin),/basis/);
 assert.throws(()=>R.reviewedRows([s],"consolidated","INE000A00000"),/ISIN/);
});
test("ownership values preserve reported percentages",()=>{
 assert.deepEqual(R.holdings([{category:"promoters",history:[{period:"Mar 2026",value:50},{period:"Dec 2025",value:101}]}]),[["promoters","Mar 2026",50]]);
});
test("corporate events preserve announcement details",()=>{
 const rows=R.actions([{name:"Dividend",amount:2,expiry_date:"2026-01-01",event_details:[{name:"Announcement date",value:"2025-12-01"}]}]);
 assert.match(rows[0][4],/Announcement date: 2025-12-01/);
});
test("daily OHLC validation and chronological sort",()=>{
 const a=["2026-12-29T00:00:00+05:30",1,3,1,2,100],b=["2026-12-28T00:00:00+05:30",2,4,1,3,0];
 assert.deepEqual(R.candles({candles:[a,b,["bad",1,1,1,1]]}).map(r=>r.close),[3,2]);
 assert.throws(()=>R.candles({candles:[a,a]}),/Duplicate/);
});
test("screener requires positive P/E and real percent",()=>{
 const a=[{name:"P/E",company_value:"20.5"},{name:"ROE",company_value:"15%"}];
 assert.equal(R.screen(a,25,12).status,"Matches filters");
 assert.equal(R.screen(a,20,12).status,"Does not match");
 assert.equal(R.screen(a.slice(0,1),25,12).status,"Missing data");
 assert.equal(R.screen([{name:"P/E",company_value:"0"},a[1]],25,12).status,"Does not match");
});
test("value comparison uses price denominator",()=>{
 assert.equal(R.valueComparison(150,100).relative,50);
 assert.throws(()=>R.valueComparison(100,0));
});