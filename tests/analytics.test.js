const test=require("node:test"),assert=require("node:assert/strict"),A=require("../analytics_engine.js");
const rows=n=>Array.from({length:n},(_,i)=>({date:new Date(Date.UTC(2025,0,1+i)).toISOString().slice(0,10),close:i+1}));
const nse="NSE_EQ|INE002A01018",bse="BSE_EQ|INE002A01018";
test("SMA warm-up, 20/50/100/200 periods and EMA seed",()=>{
 const r=A.indicators(rows(200));
 assert.equal(r[18].sma20,null);assert.equal(r[19].sma20,10.5);assert.equal(r[19].ema20,10.5);
 assert.equal(r[20].ema20,11.5);assert.equal(r[199].sma50,175.5);assert.equal(r[199].sma100,150.5);assert.equal(r[199].sma200,100.5);
});
test("Wilder RSI convention and MACD warm-up",()=>{
 const r=A.indicators(rows(40));assert.equal(r[13].rsi,null);assert.equal(r[14].rsi,100);
 assert.equal(r[24].macd,null);assert.equal(r[25].macd,7);assert.equal(r[32].signal,null);assert.equal(r[33].signal,7);assert.equal(r[33].histogram,0);
 const flat=A.indicators(rows(40).map(r=>({...r,close:100})));assert.equal(flat.at(-1).rsi,50);assert.equal(flat.at(-1).macd,0);
 assert.equal(A.indicators(rows(40).map(r=>({...r,close:100-r.close}))).at(-1).rsi,0);
});
test("CSV sorts dates, rejects duplicates invalid calendar and negative closes",()=>{
 assert.deepEqual(A.parseCloses("date,close\n2025-01-02,22\n2025-01-01,20").map(r=>r.close),[20,22]);
 for(const x of ["date,close\n2025-02-30,10","date,close\n2025-01-01,10\n2025-01-01,20","date,close\n2025-01-01,-1","date,close\n2025-01-01,0","name,price\nx,1"])assert.throws(()=>A.parseCloses(x));
});
function model(){return {version:1,watch:[{key:nse,label:"Fictional"}],holdings:[{key:nse,label:"Fictional",quantity:10,average_cost:100,manual_price:120},{key:bse,label:"Second",quantity:5,average_cost:200,manual_price:null}]};}
test("partial portfolio totals and return use only priced holdings",()=>{
 const p=A.portfolio(model());
 assert.equal(p.cost,2000);assert.equal(p.covered,1);assert.equal(p.marked_cost,1000);assert.equal(p.marked_value,1200);assert.equal(p.marked_profit,200);assert.equal(p.rows[0].return_pct,20);assert.equal(p.rows[1].profit,null);
});
test("provider snapshot never substitutes manual price; exchange identity checked",()=>{
 const p=A.portfolio(model(),[{key:bse,price:250,state:"Older trade",last_trade:"2025-01-01T00:00:00Z"}]);
 assert.equal(p.rows[0].price,null);assert.equal(p.rows[1].price,250);assert.equal(p.marked_profit,250);assert.equal(p.rows[1].source,"Older trade");
 assert.throws(()=>A.portfolio(model(),[{key:nse,price:22},{key:nse,price:25}]));
 assert.equal(A.portfolio(model(),[]).marked_value,null);
});
test("workspace validates state, same ISIN keys and quote limit",()=>{
 assert.equal(A.key("NSE_EQ"," ine002a01018 "),nse);assert.throws(()=>A.key("NSE_FO","INE002A01018"));
 assert.throws(()=>A.workspace({...model(),watch:[...model().watch,...model().watch]}));
 const m=model();m.holdings[0].quantity=1.5;assert.throws(()=>A.workspace(m));
 const s=model();s.holdings[0].average_cost=0;assert.equal(A.portfolio(s).rows[0].return_pct,null);
 const x={version:1,watch:Array.from({length:10},(_,i)=>({key:"NSE_EQ|IN"+String(i).padStart(10,"0"),label:""})),holdings:model().holdings};assert.throws(()=>A.workspace(x),/Limit/);
});