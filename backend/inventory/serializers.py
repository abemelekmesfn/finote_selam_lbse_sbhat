from rest_framework import serializers
from .models import Category, Role, Item, Loan, History, AppPhoto


class CategorySerializer(serializers.ModelSerializer):
    class Meta:
        model = Category
        fields = ["id", "name", "prefix"]


class RoleSerializer(serializers.ModelSerializer):
    class Meta:
        model = Role
        fields = ["id", "name"]


class ItemSerializer(serializers.ModelSerializer):
    category_name = serializers.CharField(source="category.name", read_only=True)

    class Meta:
        model = Item
        fields = ["id", "code", "category", "category_name", "description", "status", "note"]


class LoanSerializer(serializers.ModelSerializer):
    codes = serializers.SerializerMethodField()

    class Meta:
        model = Loan
        fields = ["id", "servant_name", "role", "servant_phone", "codes", "issued_date", "expected_return", "note"]

    def get_codes(self, obj):
        return list(obj.items.values_list("code", flat=True))


class HistorySerializer(serializers.ModelSerializer):
    class Meta:
        model = History
        fields = ["id", "servant_name", "servant_role", "code", "issued_date", "returned_date", "return_status", "note"]


class AppPhotoSerializer(serializers.ModelSerializer):
    class Meta:
        model = AppPhoto
        fields = ["id", "title", "description", "image"]
