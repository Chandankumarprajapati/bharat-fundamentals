(() => {
  "use strict";
  const $ = id => document.getElementById(id);
  const status = $("market-status"), form = $("market-form"), body = $("market-body");
  const refresh = $("market-refresh"), auto = $("market-auto"), isin = $("market-isin"), exchange = $("market-exchange");
  let timer = null, busy = false, configured = false;
  const fmt = new Intl.NumberFormat("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const date = new Intl.DateTimeFormat("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "medium" });
  const val = x => typeof x === "number" && Number.isFinite(x) ? fmt.format(x) : "—";
  const when = x => x && Number.isFinite(Date.parse(x)) ? date.format(new Date(x)) : "—";
  const stop = () => { clearInterval(timer); timer = null; auto.checked = false; };
  const clear = () => { body.replaceChildren(); $("market-table").hidden = true; };
  async function call(path) {
    const res = await fetch(path, { headers: { "X-Bharat-Local": "1" }, cache: "no-store", redirect: "error", signal: AbortSignal.timeout(15000) });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "Market connection failed.");
    return data;
  }
  function render(data) {
    body.replaceChildren();
    for (const q of data.quotes) {
      const tr = document.createElement("tr");
      const cells = [q.key.split("|")[0].replace("_EQ", ""), q.symbol || "—", val(q.price),
        val(q.previous_close), q.change_percent == null ? "—" : val(q.change_percent) + "%",
        val(q.open), val(q.high), val(q.low), q.volume == null ? "—" : q.volume.toLocaleString("en-IN"),
        when(q.last_trade), when(q.provider_response), q.state];
      for (const value of cells) {
        const td = document.createElement("td");
        td.textContent = value;
        tr.append(td);
      }
      body.append(tr);
    }
    $("market-table").hidden = false;
    status.textContent = "Upstox snapshot retrieved " + when(data.retrieved_at) + " IST. Trade age assessed at retrieval.";
  }
  async function update() {
    if (!configured || busy || document.hidden) return;
    const id = isin.value.trim().toUpperCase();
    if (!/^IN[A-Z0-9]{10}$/.test(id)) {
      stop(); clear(); status.textContent = "Enter a valid 12-character Indian ISIN."; return;
    }
    busy = true; refresh.disabled = true; isin.disabled = true; exchange.disabled = true;
    const prefixes = exchange.value === "both" ? ["NSE_EQ", "BSE_EQ"] : [exchange.value];
    const keys = prefixes.map(x => x + "|" + id).join(",");
    status.textContent = "Requesting market snapshot…";
    try {
      render(await call("/api/market/quotes?keys=" + encodeURIComponent(keys)));
    } catch (err) {
      stop(); clear(); status.textContent = "Quote unavailable: " + err.message;
    } finally {
      busy = false; refresh.disabled = false; isin.disabled = false; exchange.disabled = false;
    }
  }
  form.addEventListener("submit", event => { event.preventDefault(); update(); });
  auto.addEventListener("change", () => {
    if (!auto.checked) { stop(); return; }
    update();
    if (auto.checked) timer = setInterval(update, 5000);
  });
  for (const el of [isin, exchange]) el.addEventListener("change", () => {
    stop(); clear(); status.textContent = "Selection changed. Refresh to fetch prices.";
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden && auto.checked) {
      stop(); status.textContent = "Automatic refresh paused while the tab is hidden. Last snapshot is not current.";
    }
  });
  if (location.protocol !== "http:" || !["localhost", "127.0.0.1"].includes(location.hostname)) return;
  call("/api/market/status").then(data => {
    configured = data.configured === true;
    if (!configured) { status.textContent = "Local server running without a market token. Offline features remain available."; return; }
    form.hidden = false;
    status.textContent = "Private token configured (not yet verified). Enter the company's ISIN.";
  }).catch(() => { status.textContent = "Private quote bridge not running. See setup instructions."; });
})();
