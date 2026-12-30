import json
import os
import threading
import unittest
from http.server import HTTPServer
from unittest.mock import patch
from urllib.error import HTTPError
from urllib.request import urlopen, Request
from tools.market_server import choose_token, Handler


class LauncherTests(unittest.TestCase):
    def test_explicit_offline_ignores_environment_and_prompt(self):
        with patch.dict(os.environ, {"UPSTOX_ANALYTICS_TOKEN": "private-test"}), patch("tools.market_server.getpass.getpass") as prompt:
            self.assertEqual(choose_token(True), "")
            prompt.assert_not_called()
            self.assertEqual(choose_token(False), "private-test")
            prompt.assert_not_called()

    def test_hidden_prompt_when_no_environment_token(self):
        with patch.dict(os.environ, {"UPSTOX_ANALYTICS_TOKEN": ""}), patch("tools.market_server.getpass.getpass", return_value="  test-value  ") as prompt:
            self.assertEqual(choose_token(), "test-value")
            prompt.assert_called_once()

    def test_local_research_http_offline_and_mocked(self):
        with HTTPServer(("127.0.0.1", 0), Handler) as server:
            server.token = ""
            server.last_request = -float("inf")
            thread = threading.Thread(target=server.serve_forever, daemon=True)
            thread.start()
            root = f"http://127.0.0.1:{server.server_port}"
            path = "/api/research?kind=share-holdings&isin=INE002A01018"
            req = Request(root+path, headers={"X-Bharat-Local":"1"})
            try:
                with self.assertRaises(HTTPError) as err:
                    urlopen(req)
                self.assertEqual(err.exception.code, 503)
                err.exception.close()
                server.token = "synthetic-test"
                with patch("tools.market_server.fetch_research", return_value={"kind":"share-holdings","isin":"INE002A01018","data":[]}) as fetch:
                    with urlopen(req) as result:
                        self.assertEqual(json.load(result)["kind"],"share-holdings")
                    fetch.assert_called_once()
                with self.assertRaises(HTTPError) as err:
                    urlopen(Request(root+"/api/research?kind=share-holdings&isin=INE002A01018", headers={"X-Bharat-Local":"1","Origin":"https://outside.example"}))
                self.assertEqual(err.exception.code,403)
                err.exception.close()
            finally:
                server.shutdown()
                thread.join()

if __name__ == "__main__":
    unittest.main()
