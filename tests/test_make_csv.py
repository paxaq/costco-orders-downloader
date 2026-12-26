import csv
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NAMES = ["costco-receipts.csv", "costco-receipt-items.csv", "costco-online-orders.csv"]


class MakeCsvTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        with tempfile.TemporaryDirectory() as tmp:
            subprocess.run(
                [sys.executable, ROOT / "make-csv.py", ROOT / "tests/fixtures/sample-orders.json"],
                cwd=tmp, check=True, capture_output=True,
            )
            cls.tables = {}
            for name in NAMES:
                with open(Path(tmp) / name, newline="", encoding="utf-8-sig") as f:
                    cls.tables[name] = list(csv.DictReader(f))

    def test_receipts(self):
        sale, refund = self.tables["costco-receipts.csv"]
        self.assertEqual(sale["tenders"], "TEST CARD 21")
        self.assertEqual((refund["transaction_type"], refund["total"]), ("Refund", "-8"))

    def test_receipt_items(self):
        rows = self.tables["costco-receipt-items.csv"]
        self.assertEqual(len(rows), 3)
        self.assertEqual(rows[0]["description"], "SAMPLE, LARGE")

    def test_online_orders(self):
        newest, oldest = self.tables["costco-online-orders.csv"]
        self.assertEqual((newest["order_number"], newest["item_number"]), ("TEST-2", ""))
        self.assertEqual(oldest["tracking_number"], "TRACK-1")

    def test_columns_match_browser_script(self):
        script = (ROOT / "costco-orders-downloader.js").read_text(encoding="utf-8")
        for name in NAMES:
            header = re.search(re.escape(f"save('{name}', csv([") + r"\s*\[(.*?)\]", script, re.S).group(1)
            self.assertEqual(re.findall(r"'(\w+)'", header), list(self.tables[name][0]), name)


if __name__ == "__main__":
    unittest.main()
