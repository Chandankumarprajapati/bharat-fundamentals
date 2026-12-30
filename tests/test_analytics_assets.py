import threading
import unittest
from http.server import HTTPServer
from urllib.request import urlopen
from urllib.error import HTTPError
from tools.market_server import Handler

class AnalyticsAssetsTests(unittest.TestCase):
    def test_allowlisted_analytics_assets(self):
        with HTTPServer(("127.0.0.1",0),Handler) as server:
            thread=threading.Thread(target=server.serve_forever,daemon=True)
            thread.start()
            base=f"http://127.0.0.1:{server.server_port}"
            try:
                for path, marker in (("/analytics.js",b"bharat-history"),("/analytics_engine.js",b"BharatAnalytics")):
                    with urlopen(base+path) as res:
                        self.assertEqual(res.status,200)
                        self.assertIn(marker,res.read())
                        self.assertEqual(res.headers.get("Cache-Control"),"no-store")
                        self.assertIn("text/javascript",res.headers.get("Content-Type"))
                with self.assertRaises(HTTPError) as err:
                    urlopen(base+"/tests/analytics.test.js")
                self.assertEqual(err.exception.code,404)
                err.exception.close()
            finally:
                server.shutdown()
                thread.join()

if __name__=="__main__":
    unittest.main()
