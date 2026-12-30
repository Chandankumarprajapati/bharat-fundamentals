import unittest
from datetime import datetime, timezone
from unittest.mock import patch
from tools.market_server import research_url, fetch_research, MarketError

ISIN = "INE002A01018"

def params(**kwargs):
    return {k:[v] for k,v in kwargs.items()}

class ResearchTests(unittest.TestCase):
    def test_statement_urls(self):
        p = params(isin=ISIN, kind="income-statement", basis="standalone")
        url = research_url(p)
        self.assertEqual(url, "https://api.upstox.com/v2/fundamentals/INE002A01018/income-statement?type=standalone&fs=true&time_period=yearly")
        for kind in ("cash-flow", "balance-sheet"):
            self.assertNotIn("time_period", research_url(params(isin=ISIN,kind=kind,basis="consolidated")))

    def test_history(self):
        url = research_url(params(isin=ISIN,kind="history",exchange="BSE_EQ",days="90"),datetime(2026,12,30,tzinfo=timezone.utc))
        self.assertIn("BSE_EQ%7CINE002A01018/days/1/2026-12-29/2026-10-01",url)

    def test_reject_untrusted_routes(self):
        for p in (params(isin="../evil",kind="key-ratios"),params(isin=ISIN,kind="../../orders"),
                  params(isin=ISIN,kind="key-ratios",url="https://evil"),params(isin=ISIN,kind="history",exchange="evil",days="90"),
                  {"isin":[ISIN,"other"],"kind":["key-ratios"]}):
            with self.subTest(p=p),self.assertRaises(MarketError):
                research_url(p)

    def test_provider_response(self):
        p=params(isin=ISIN,kind="share-holdings")
        with patch("tools.market_server.fetch_data",return_value={"data":[{"category":"promoters"}]}) as fetch:
            result=fetch_research("private",p)
            self.assertEqual(result["isin"],ISIN)
            self.assertEqual(result["kind"],"share-holdings")
            self.assertNotIn("private",str(result))
            fetch.assert_called_once_with("private","https://api.upstox.com/v2/fundamentals/INE002A01018/share-holdings")
        with patch("tools.market_server.fetch_data",return_value={"data":{}}),self.assertRaises(MarketError):
            fetch_research("private",p)
