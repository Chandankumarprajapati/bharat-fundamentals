import unittest
from pathlib import Path
from tempfile import TemporaryDirectory
from tools.report_review import find_candidates, build_reviewed, extract_pdf, main

def approved(**changes):
    return dict(metric="revenue", pdf_file="fictional.pdf", pdf_page="12", line="3",
                evidence="Revenue from operations 1,200 1,000", candidate_numbers="1,200 | 1,000",
                approved="yes", year="2026", basis="consolidated", value="1200",
                unit="INR_LAKH", review_note="Confirmed FY26 column and lakh units") | changes


class ReportReviewTests(unittest.TestCase):
    def test_find_candidate_and_keep_page(self):
        rows = list(find_candidates([(7, "Notes\nRevenue from operations 1,200 1,000")], "report.pdf"))
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["pdf_page"], 7)
        self.assertEqual(rows[0]["line"], 2)
        self.assertEqual(rows[0]["approved"], "")
        self.assertEqual(rows[0]["value"], "")
        self.assertIn("1,200", rows[0]["candidate_numbers"])

    def test_no_approval_no_value(self):
        with self.assertRaisesRegex(ValueError, "No approved"):
            build_reviewed([approved(approved="")])

    def test_convert_lakh_and_keep_evidence(self):
        row, = build_reviewed([approved()])
        self.assertEqual(row["revenue"], "12.00")
        self.assertIn("physical PDF page 12", row["revenue_source"])
        self.assertIn("Confirmed FY26", row["revenue_source"])

    def test_converted_shares_and_negative_profit(self):
        row, = build_reviewed([approved(metric="shares", value="50000000", unit="SHARES"),
                               approved(metric="net_profit", value="-4.5", unit="INR_CR")])
        self.assertEqual(row["shares"], "5.0000000")
        self.assertEqual(row["net_profit"], "-4.5")

    def test_reject_duplicates(self):
        with self.assertRaisesRegex(ValueError, "Duplicate"):
            build_reviewed([approved(), approved()])

    def test_reject_mixed_basis(self):
        with self.assertRaisesRegex(ValueError, "Do not mix"):
            build_reviewed([approved(), approved(metric="assets", basis="standalone")])

    def test_reject_unit_mismatch_and_nondecimal(self):
        for bad in (approved(unit="SHARES"), approved(value="1,000"), approved(value="NaN"),
                    approved(metric="capex", value="-100")):
            with self.assertRaises(ValueError):
                build_reviewed([bad])

    def test_reject_missing_evidence_and_review_note(self):
        for bad in (approved(evidence=""), approved(review_note=""), approved(pdf_page="0")):
            with self.assertRaises(ValueError):
                build_reviewed([bad])

    def test_formula_escape(self):
        rows = list(find_candidates([(1, "= Revenue from operations 100")], "=name.pdf"))
        self.assertTrue(rows[0]["evidence"].startswith("'="))
        self.assertTrue(rows[0]["pdf_file"].startswith("'="))

    def test_cli_build_with_reviewed_csv(self):
        import csv
        example = Path("examples/fictional-reviewed-candidates.csv")
        with TemporaryDirectory() as d:
            out = Path(d) / "financials.csv"
            self.assertEqual(main(["build", str(example), str(out)]), 0)
            with out.open(encoding="utf-8-sig") as f:
                row, = list(csv.DictReader(f))
            self.assertEqual(row["revenue"], "1200")
            self.assertEqual(row["shares"], "52.0000000")
            self.assertEqual(row["debt"], "")
            self.assertIn("physical PDF page 12", row["revenue_source"])

    def test_pdf_integration(self):
        from pypdf import PdfWriter
        from pypdf.generic import DictionaryObject, NameObject, DecodedStreamObject
        with TemporaryDirectory() as d:
            pdf = Path(d) / "synthetic.pdf"
            writer = PdfWriter()
            writer.add_blank_page(width=612, height=792)
            page = writer.add_blank_page(width=612, height=792)
            font = DictionaryObject({NameObject("/Type"): NameObject("/Font"),
                                     NameObject("/Subtype"): NameObject("/Type1"),
                                     NameObject("/BaseFont"): NameObject("/Helvetica")})
            page[NameObject("/Resources")] = DictionaryObject({
                NameObject("/Font"): DictionaryObject({NameObject("/F1"): font})
            })
            stream = DecodedStreamObject()
            stream.set_data(b"BT /F1 12 Tf 50 700 Td (Revenue from operations 1200 1000) Tj ET")
            page[NameObject("/Contents")] = stream
            with pdf.open("wb") as f:
                writer.write(f)
            rows, blank = extract_pdf(pdf)
            self.assertEqual(blank, [1])
            self.assertEqual(rows[0]["pdf_page"], 2)
            self.assertIn("1200", rows[0]["evidence"])
            out = Path(d) / "candidates.csv"
            self.assertEqual(main(["scan", str(pdf), str(out), "--first-page", "2"]), 0)
            self.assertTrue(out.exists())
            self.assertEqual(main(["scan", str(pdf), str(out)]), 2)


if __name__ == "__main__":
    unittest.main()
