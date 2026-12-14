import uuid
from django.db import models


class Category(models.Model):
    name = models.CharField(max_length=100, unique=True)
    prefix = models.CharField(max_length=20, blank=True, default="")

    def __str__(self):
        return self.name


class Role(models.Model):
    name = models.CharField(max_length=100, unique=True)

    def __str__(self):
        return self.name


class Item(models.Model):
    AVAILABLE = "AVAILABLE"
    ISSUED = "ISSUED"
    LAUNDRY = "LAUNDRY"
    REPAIR = "REPAIR"
    STATUS_CHOICES = [
        (AVAILABLE, "Available"),
        (ISSUED, "Issued"),
        (LAUNDRY, "Laundry"),
        (REPAIR, "Repair"),
    ]

    code = models.CharField(max_length=100, unique=True)
    category = models.ForeignKey(Category, on_delete=models.PROTECT, related_name="items")
    description = models.CharField(max_length=255, blank=True, default="")
    status = models.CharField(max_length=20, choices=STATUS_CHOICES, default=AVAILABLE)
    note = models.CharField(max_length=255, blank=True, default="")

    def __str__(self):
        return self.code


class Loan(models.Model):
    id = models.UUIDField(primary_key=True, default=uuid.uuid4, editable=False)
    servant_name = models.CharField(max_length=150)
    role = models.CharField(max_length=150)
    servant_phone = models.CharField(max_length=50, blank=True, default="")
    issued_date = models.DateField()
    expected_return = models.DateField()
    note = models.CharField(max_length=255, blank=True, default="")
    items = models.ManyToManyField(Item, related_name="loans")


class History(models.Model):
    servant_name = models.CharField(max_length=150)
    servant_role = models.CharField(max_length=150)
    code = models.CharField(max_length=100)
    issued_date = models.DateField()
    returned_date = models.DateField()
    return_status = models.CharField(max_length=20)
    note = models.CharField(max_length=255, blank=True, default="")


class AppPhoto(models.Model):
    title = models.CharField(max_length=255, blank=True, default="የተቀመጠ ፎቶ")
    description = models.CharField(max_length=255, blank=True, default="")
    image = models.ImageField(upload_to="photos/")
