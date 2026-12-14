from datetime import date
from django.conf import settings
from django.db import transaction
from rest_framework import status, viewsets
from rest_framework.decorators import action, api_view
from rest_framework.response import Response

from .models import Category, Role, Item, Loan, History, AppPhoto
from .serializers import CategorySerializer, RoleSerializer, ItemSerializer, LoanSerializer, HistorySerializer, AppPhotoSerializer


@api_view(["POST"])
def unlock(request):
    entered = str(request.data.get("password", "")).strip()
    configured = str(getattr(settings, "APP_PASSCODE", "7898")).strip()
    if entered == configured:
        return Response({"unlocked": True})
    return Response({"unlocked": False}, status=status.HTTP_401_UNAUTHORIZED)


class CategoryViewSet(viewsets.ModelViewSet):
    queryset = Category.objects.all().order_by("id")
    serializer_class = CategorySerializer


class RoleViewSet(viewsets.ModelViewSet):
    queryset = Role.objects.all().order_by("id")
    serializer_class = RoleSerializer


class ItemViewSet(viewsets.ModelViewSet):
    queryset = Item.objects.select_related("category").all().order_by("code")
    serializer_class = ItemSerializer

    @action(detail=False, methods=["post"])
    def batch(self, request):
        category_id = request.data.get("category")
        prefix = str(request.data.get("prefix", "")).strip().upper()
        start = int(request.data.get("start", 1))
        end = int(request.data.get("end", 1))
        pad = int(request.data.get("pad", 3))
        description = request.data.get("description", "")
        if end < start:
            return Response({"detail": "Invalid range"}, status=400)
        if end - start > 300:
            return Response({"detail": "Maximum 300 codes"}, status=400)
        try:
            category = Category.objects.get(id=category_id)
        except Category.DoesNotExist:
            return Response({"detail": "Invalid category"}, status=400)
        added = 0
        skipped = 0
        for number in range(start, end + 1):
            code = prefix + str(number).zfill(pad)
            if Item.objects.filter(code__iexact=code).exists():
                skipped += 1
                continue
            Item.objects.create(code=code, category=category, description=description or category.name)
            added += 1
        return Response({"added": added, "skipped": skipped})

    @action(detail=True, methods=["post"])
    def ready(self, request, pk=None):
        item = self.get_object()
        item.status = Item.AVAILABLE
        item.note = ""
        item.save(update_fields=["status", "note"])
        return Response(ItemSerializer(item).data)


class LoanViewSet(viewsets.ModelViewSet):
    queryset = Loan.objects.prefetch_related("items").all().order_by("-issued_date")
    serializer_class = LoanSerializer

    def create(self, request, *args, **kwargs):
        codes = request.data.get("codes", [])
        if not codes:
            return Response({"detail": "At least one code is required"}, status=400)
        with transaction.atomic():
            items = list(Item.objects.select_for_update().filter(code__in=codes))
            if len(items) != len(codes):
                return Response({"detail": "One or more codes do not exist"}, status=400)
            unavailable = [item.code for item in items if item.status != Item.AVAILABLE]
            if unavailable:
                return Response({"detail": "Unavailable codes", "codes": unavailable}, status=400)

            loan = Loan.objects.create(
                servant_name=request.data["servant_name"],
                role=request.data["role"],
                servant_phone=request.data.get("servant_phone", ""),
                issued_date=request.data.get("issued_date", date.today()),
                expected_return=request.data["expected_return"],
                note=request.data.get("note", ""),
            )
            loan.items.set(items)
            for item in items:
                item.status = Item.ISSUED
                item.note = loan.servant_name
                item.save(update_fields=["status", "note"])
            role_name = loan.role
            if role_name and not Role.objects.filter(name=role_name).exists():
                Role.objects.create(name=role_name)
        return Response(LoanSerializer(loan).data, status=201)

    @action(detail=True, methods=["post"])
    def return_items(self, request, pk=None):
        loan = self.get_object()
        returns = request.data.get("returns", [])
        with transaction.atomic():
            for entry in returns:
                code = entry["code"]
                try:
                    item = loan.items.get(code=code)
                except Item.DoesNotExist:
                    continue
                new_status = entry.get("status", Item.AVAILABLE)
                if new_status not in [Item.AVAILABLE, Item.LAUNDRY, Item.REPAIR]:
                    new_status = Item.AVAILABLE
                note = entry.get("note", "")
                item.status = new_status
                item.note = "" if new_status == Item.AVAILABLE else (note or ("እጥበት ላይ" if new_status == Item.LAUNDRY else "ጥገና ላይ"))
                item.save(update_fields=["status", "note"])
                History.objects.create(
                    servant_name=loan.servant_name,
                    servant_role=loan.role,
                    code=code,
                    issued_date=loan.issued_date,
                    returned_date=date.today(),
                    return_status=new_status,
                    note=note or loan.note,
                )
            loan.delete()
        return Response({"returned": True})


class HistoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = History.objects.all().order_by("-returned_date", "-id")
    serializer_class = HistorySerializer


class AppPhotoViewSet(viewsets.ModelViewSet):
    queryset = AppPhoto.objects.all().order_by("-id")
    serializer_class = AppPhotoSerializer

    def destroy(self, request, *args, **kwargs):
        photo = self.get_object()
        photo.image.delete(save=False)
        photo.delete()
        return Response(status=204)
