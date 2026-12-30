"""Optional private NSE/BSE quotation bridge. Python standard library only."""

import argparse
import getpass
import json
import math
import os
import re
import time
import webbrowser
from datetime import datetime, timezone, timedelta
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import parse_qs, urlencode, urlsplit, quote
from urllib.request import HTTPRedirectHandler, Request, build_opener

ROOT = Path(__file__).resolve().parents[1]
UPSTREAM = "https://api.upstox.com/v3/market-quote/quotes"
KEY = re.compile(r"(?:NSE_EQ|BSE_EQ)\|IN[A-Z0-9]{10}", re.ASCII)
STATIC = {"/": ("index.html", "text/html"), "/index.html": ("index.html", "text/html"),
          "/style.css": ("style.css", "text/css"), "/app.js": ("app.js", "text/javascript"),
          "/engine.js": ("engine.js", "text/javascript"), "/market.js": ("market.js", "text/javascript"),
          "/research.js": ("research.js", "text/javascript"), "/research_engine.js": ("research_engine.js", "text/javascript"),
          "/analytics.js": ("analytics.js", "text/javascript"), "/analytics_engine.js": ("analytics_engine.js", "text/javascript")}


class MarketError(Exception):
    def __init__(self, code, message):
        self.code = code
        super().__init__(message)


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def validate_keys(raw):
    keys = raw.split(",")
    if not 1 <= len(keys) <= 10 or len(set(keys)) != len(keys) or any(not KEY.fullmatch(k) for k in keys):
        raise MarketError(400, "Supply distinct NSE_EQ or BSE_EQ instrument keys with Indian ISINs (maximum ten).")
    return keys


def number(value, *, positive=False):
    if isinstance(value, bool) or not isinstance(value, (int, float)):
        return None
    try:
        if math.isfinite(value) and (not positive or value > 0):
            return value
    except OverflowError:
        pass
    return None


def timestamp(value):
    try:
        if isinstance(value, bool):
            return None
        if isinstance(value, (int, float)) or (isinstance(value, str) and value.isdigit()):
            dt = datetime.fromtimestamp(float(value) / 1000, timezone.utc)
        elif isinstance(value, str):
            dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
            if dt.tzinfo is None:
                return None
        else:
            return None
        return dt.astimezone(timezone.utc).isoformat()
    except (ValueError, OverflowError, OSError):
        return None


def normalize(payload, keys, now=None):
    if not isinstance(payload, dict) or payload.get("status") != "success" or not isinstance(payload.get("data"), dict):
        raise MarketError(502, "Unexpected market provider response.")
    now = now or datetime.now(timezone.utc)
    found = {}
    for quote in payload["data"].values():
        if isinstance(quote, dict) and isinstance(quote.get("instrument_token"), str):
            key = quote["instrument_token"]
            if key in keys:
                if key in found:
                    raise MarketError(502, "Duplicate instrument in provider response.")
                found[key] = quote
    result = []
    for key in keys:
        q = found.get(key, {})
        price = number(q.get("last_price"), positive=True)
        close = number(q.get("prev_close_price"), positive=True)
        last_trade = timestamp(q.get("last_trade_time"))
        response_time = timestamp(q.get("timestamp"))
        age = (now - datetime.fromisoformat(last_trade)).total_seconds() if last_trade else None
        state = ("Unavailable" if price is None else "Trade time unknown" if age is None or age < -5
                 else "Recent trade" if age <= 60 else "Older trade")
        ohlc = q.get("ohlc")
        ohlc = ohlc if isinstance(ohlc, dict) else {}
        result.append({"key": key, "symbol": q.get("symbol") if isinstance(q.get("symbol"), str) else None,
                       "price": price, "previous_close": close,
                       "change_percent": number((price / close - 1) * 100) if price is not None and close is not None else None,
                       "open": number(ohlc.get("open"), positive=True), "high": number(ohlc.get("high"), positive=True),
                       "low": number(ohlc.get("low"), positive=True), "volume": number(q.get("volume")),
                       "last_trade": last_trade, "provider_response": response_time, "state": state})
    return {"provider": "Upstox", "retrieved_at": now.isoformat(), "quotes": result}


def fetch_data(token, url):
    request = Request(url,
                      headers={"Authorization": "Bearer " + token, "Accept": "application/json"})
    try:
        with build_opener(NoRedirect()).open(request, timeout=10) as response:
            raw = response.read(2_000_001)
        if len(raw) > 2_000_000:
            raise MarketError(502, "Market provider response too large.")
        payload = json.loads(raw, parse_constant=lambda value: None, parse_float=lambda value: number(float(value)))
        if not isinstance(payload, dict) or payload.get('status') != 'success' or 'data' not in payload:
            raise MarketError(502, 'Unexpected provider response.')
        return payload
    except HTTPError as exc:
        if exc.code in (401, 403):
            raise MarketError(401, "Provider rejected access. Check or renew your private Analytics Token.") from None
        if exc.code == 429:
            raise MarketError(429, "Provider rate limit reached. Wait before retrying.") from None
        if exc.code == 400:
            raise MarketError(400, "Provider rejected instrument keys. Check the ISIN and exchange listing.") from None
        raise MarketError(502, "Market provider request failed.") from None
    except (URLError, OSError, ValueError):
        raise MarketError(502, "Market provider unavailable or returned invalid data.") from None


def fetch_quotes(token, keys):
    return normalize(fetch_data(token, UPSTREAM + "?" + urlencode({"instrument_key": ",".join(keys)})), keys)


STATEMENTS = {"income-statement", "balance-sheet", "cash-flow"}
RESEARCH = STATEMENTS | {"share-holdings", "corporate-actions", "key-ratios", "history"}


def research_url(params, now=None):
    if any(len(v) != 1 for v in params.values()):
        raise MarketError(400, "Duplicate research parameters.")
    p = {k: v[0] for k, v in params.items()}
    isin, kind = p.get("isin", ""), p.get("kind", "")
    if not re.fullmatch(r"IN[A-Z0-9]{10}", isin) or kind not in RESEARCH:
        raise MarketError(400, "Invalid ISIN or research category.")
    base = f"https://api.upstox.com/v2/fundamentals/{isin}/{kind}"
    if kind in STATEMENTS:
        if set(p) != {"isin", "kind", "basis"} or p["basis"] not in ("consolidated", "standalone"):
            raise MarketError(400, "Select a statement basis.")
        query = {"type": p["basis"], "fs": "true"}
        if kind == "income-statement":
            query["time_period"] = "yearly"
        return base + "?" + urlencode(query)
    if kind == "history":
        if set(p) != {"isin", "kind", "exchange", "days"} or p["exchange"] not in ("NSE_EQ", "BSE_EQ") or p["days"] not in ("90", "365", "1095"):
            raise MarketError(400, "Invalid historical exchange or duration.")
        # Prior calendar day: never imply the current session's candle is final.
        now = now or datetime.now(timezone(timedelta(hours=5, minutes=30)))
        end = now.date() - timedelta(days=1)
        start = end - timedelta(days=int(p["days"]) - 1)
        key = quote(p["exchange"] + "|" + isin, safe="")
        return f"https://api.upstox.com/v3/historical-candle/{key}/days/1/{end}/{start}"
    if set(p) != {"isin", "kind"}:
        raise MarketError(400, "Unexpected research parameters.")
    return base


def fetch_research(token, params):
    url = research_url(params)
    payload = fetch_data(token, url)
    kind = params["kind"][0]
    result = payload["data"]
    expected = dict if kind in STATEMENTS or kind == "history" else list
    if not isinstance(result, expected):
        raise MarketError(502, "Unexpected research data format.")
    return {"provider": "Upstox", "retrieved_at": datetime.now(timezone.utc).isoformat(),
            "isin": params["isin"][0], "kind": kind, "data": result}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass  # Never log requests or credentials.

    def reply(self, code, data, media="application/json"):
        if media == "application/json":
            data = json.dumps(data, allow_nan=False).encode()
        self.send_response(code)
        self.send_header("Content-Type", media + "; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
        self.end_headers()
        self.wfile.write(data)

    def do_GET(self):
        host = self.headers.get("Host")
        port = self.server.server_port
        if host not in (f"127.0.0.1:{port}", f"localhost:{port}"):
            return self.reply(403, {"error": "Local requests only."})
        path = urlsplit(self.path)
        if path.path in STATIC:
            filename, media = STATIC[path.path]
            return self.reply(200, (ROOT / filename).read_bytes(), media)
        if path.path not in ("/api/market/status", "/api/market/quotes", "/api/research"):
            return self.reply(404, {"error": "Not found."})
        origin = self.headers.get("Origin")
        if (self.headers.get("X-Bharat-Local") != "1" or
                (origin and origin != "http://" + host) or
                self.headers.get("Sec-Fetch-Site") not in (None, "same-origin")):
            return self.reply(403, {"error": "Local same-origin requests only."})
        if path.path == "/api/market/status":
            return self.reply(200, {"configured": bool(self.server.token)})
        if not self.server.token:
            return self.reply(503, {"error": "No Analytics Token configured. Restart the local server."})
        try:
            params = parse_qs(path.query)
            if path.path == "/api/research":
                research_url(params)
                now = time.monotonic()
                if now - getattr(self.server, "last_research", -math.inf) < 0.5:
                    raise MarketError(429, "Wait before requesting another research snapshot.")
                self.server.last_research = now
                return self.reply(200, fetch_research(self.server.token, params))
            if set(params) != {"keys"} or len(params["keys"]) != 1:
                raise MarketError(400, "Provide exactly one keys parameter.")
            keys = validate_keys(params["keys"][0])
            now = time.monotonic()
            if now - self.server.last_request < 3:
                raise MarketError(429, "Wait three seconds between quote requests.")
            self.server.last_request = now
            return self.reply(200, fetch_quotes(self.server.token, keys))
        except MarketError as exc:
            return self.reply(exc.code, {"error": str(exc)})


def choose_token(offline=False):
    if offline:
        return ""
    token = os.environ.get("UPSTOX_ANALYTICS_TOKEN", "").strip()
    if token:
        return token
    return getpass.getpass("Private Upstox Analytics Token (Enter for offline mode): ").strip()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--port", type=int, default=8770)
    parser.add_argument("--offline", action="store_true", help="Do not access provider data, even if a token is configured.")
    parser.add_argument("--open-browser", action="store_true", help="Open the private dashboard in your default browser.")
    args = parser.parse_args()
    if not 0 <= args.port <= 65535:
        parser.error("Port must be between 0 and 65535.")
    token = choose_token(args.offline)
    try:
        server = HTTPServer(("127.0.0.1", args.port), Handler)
    except OSError:
        parser.exit(1, "Cannot start local server. Try --port 8771 or close the existing server.\n")
    with server:
        server.token = token
        server.last_request = -math.inf
        url = f"http://127.0.0.1:{server.server_port}/"
        print(f"Open {url} (Ctrl+C to stop).", flush=True)
        if args.open_browser:
            try:
                webbrowser.open(url)
            except webbrowser.Error:
                print("Browser could not open automatically. Use the address shown above.", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
