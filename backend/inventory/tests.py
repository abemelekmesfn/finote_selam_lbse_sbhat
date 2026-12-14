from datetime import date

from django.test import TransactionTestCase
from rest_framework.test import APIClient

from .models import Category, History, Item, Loan


class LoanCreationTests(TransactionTestCase):
    def setUp(self):
        self.client = APIClient()
        self.category = Category.objects.create(name="Test category")
        self.item = Item.objects.create(code="TEST-LOAN-001", category=self.category)

    def test_creates_loan_and_marks_selected_item_issued(self):
        response = self.client.post(
            "/api/loans/",
            {
                "servant_name": "Test servant",
                "role": "Test role",
                "expected_return": "2099-01-01",
                "codes": [self.item.code],
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(Loan.objects.count(), 1)
        self.item.refresh_from_db()
        self.assertEqual(self.item.status, Item.ISSUED)

    def test_return_records_history_and_updates_item_status(self):
        loan = Loan.objects.create(
            servant_name="Test servant",
            role="Test role",
            issued_date=date.today(),
            expected_return=date.today(),
        )
        loan.items.add(self.item)
        self.item.status = Item.ISSUED
        self.item.save(update_fields=["status"])

        response = self.client.post(
            f"/api/loans/{loan.id}/return_items/",
            {
                "returns": [
                    {
                        "code": self.item.code,
                        "status": Item.LAUNDRY,
                        "note": "Needs washing",
                    }
                ]
            },
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertFalse(Loan.objects.filter(id=loan.id).exists())
        self.item.refresh_from_db()
        self.assertEqual(self.item.status, Item.LAUNDRY)
        self.assertEqual(self.item.note, "Needs washing")
        self.assertEqual(History.objects.count(), 1)

        history_response = self.client.get("/api/history/")
        self.assertEqual(history_response.status_code, 200)
        self.assertEqual(history_response.data[0]["code"], self.item.code)
