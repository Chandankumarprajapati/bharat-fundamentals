import json
import threading
import unittest
from datetime import datetime, timezone
from http.server import HTTPServer
from urllib.error import HTTPError
from urllib.request import Request, urlopen
from unittest.mock import patch

from tools.market_server import Handler, MarketError, normalize, validate_keys, fetch_quotes

NSE = "NSE_EQ|INE002A01018"
BSE = "BSE_EQ|INE002A01018"
NOW = datetime(2026, 12, 30, 10, 0, tzinfo=timezone.utc)


class MarketTests(unittest.TestCase):
    def test_keys(self):
        self.assertEqual(validate_keys(NSE + "," + BSE), [NSE, BSE])
        for key in ("", "NSE_EQ|wrong", NSE + "," + NSE, "https://example.com", "NSE_FO|INE002A01018"):
            with self.subTest(key=key), self.assertRaises(MarketError):
                validate_keys(key)

    def test_quotes_match_identity_not_symbol(self):
        data = {"status": "success", "data": {"not-a-symbol-key": {
            "instrument_token": NSE, "symbol": "EXAMPLE", "last_price": 110, "prev_close_price": 100,
            "last_trade_time": str(int(NOW.timestamp() * 1000)), "timestamp": NOW.isoformat(),
            "ohlc": {"open": 102}, "volume": 1000}}}
        result = normalize(data, [BSE, NSE], NOW)["quotes"]
        self.assertEqual(result[0]["state"], "Unavailable")
        self.assertIsNone(result[0]["price"])
        self.assertEqual(result[1]["state"], "Recent trade")
        self.assertAlmostEqual(result[1]["change_percent"], 10)
        self.assertEqual(result[1]["open"], 102)

    def test_response_timestamp_not_trade_time(self):
        q = {"instrument_token": NSE, "last_price": 110, "timestamp": NOW.isoformat(),
             "last_trade_time": "1700000000000"}
        data = {"status": "success", "data": {"a": q}}
        self.assertEqual(normalize(data, [NSE], NOW)["quotes"][0]["state"], "Older trade")
        q.pop("last_trade_time")
        self.assertEqual(normalize(data, [NSE], NOW)["quotes"][0]["state"], "Trade time unknown")

    def test_invalid_values_and_payload(self):
        q = {"instrument_token": NSE, "last_price": float("nan"), "prev_close_price": 0}
        row = normalize({"status": "success", "data": {"a": q}}, [NSE], NOW)["quotes"][0]
        self.assertIsNone(row["price"])
        self.assertIsNone(row["change_percent"])
        with self.assertRaises(MarketError):
            normalize({"status": "error"}, [NSE], NOW)

    def test_provider_error_sanitized(self):
        with patch("tools.market_server.build_opener") as opener:
            opener.return_value.open.side_effect = HTTPError("https://example.com", 401, "secret body", {}, None)
            with self.assertRaises(MarketError) as err:
                fetch_quotes("secret-token", [NSE])
            self.assertEqual(err.exception.code, 401)
            self.assertNotIn("secret", str(err.exception))

    def test_http_loopback_guards(self):
        with HTTPServer(("127.0.0.1", 0), Handler) as server:
            server.token = "not-a-real-token"
            server.last_request = -float("inf")
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            root = f"http://127.0.0.1:{server.server_port}"
            try:
                headers = {"X-Bharat-Local": "1"}
                with urlopen(Request(root + "/api/market/status", headers=headers)) as r:
                    self.assertEqual(json.load(r), {"configured": True})
                    self.assertIsNone(r.headers.get("Access-Control-Allow-Origin"))
                for path, headers, code in [
                    ("/api/market/status", {}, 403),
                    ("/api/market/status", {"X-Bharat-Local": "1", "Host": "evil.example"}, 403),
                    ("/api/market/status", {"X-Bharat-Local": "1", "Origin": "https://evil.example"}, 403),
                    ("/tools/market_server.py", {}, 404),
                    ("/api/market/quotes?keys=bad", {"X-Bharat-Local": "1"}, 400),
                ]:
                    with self.subTest(path=path), self.assertRaises(HTTPError) as err:
                        urlopen(Request(root + path, headers=headers))
                    self.assertEqual(err.exception.code, code)
            finally:
                server.shutdown()
                thread.join()


if __name__ == "__main__":
    unittest.main()
