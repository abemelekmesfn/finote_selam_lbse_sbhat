from django.db import migrations


def seed(apps, schema_editor):
    Category = apps.get_model("inventory", "Category")
    Role = apps.get_model("inventory", "Role")
    Item = apps.get_model("inventory", "Item")

    categories = [
        ("ካባ", "KB-"), ("ቀሚስ", "KM-"), ("መጎናጸፊያ", "MG-"),
        ("ጸናጽል", "TS-"), ("መቋሚያ", "MQ-"), ("ነብስ / ሌላ ልብሰ ስብሐት", "NB-"),
    ]
    cat_objects = {}
    for name, prefix in categories:
        cat_objects[name], _ = Category.objects.get_or_create(name=name, defaults={"prefix": prefix})

    for role in ["ካህን", "ዲያቆን", "መዘምራን", "ንዋየ ቅድሳት ጠባቂ", "የሰንበት ት/ቤት አገልጋይ"]:
        Role.objects.get_or_create(name=role)

    items = [
        ("KB-001", "ካባ", "ነጭ ጥልፍ ካባ", "AVAILABLE"),
        ("KB-002", "ካባ", "ወርቃማ ካባ", "AVAILABLE"),
        ("KM-001", "ቀሚስ", "ነጭ የአገልግሎት ቀሚስ", "AVAILABLE"),
        ("KM-002", "ቀሚስ", "ቀጭን ነጭ ቀሚስ", "LAUNDRY"),
        ("MG-001", "መጎናጸፊያ", "ሰማያዊ መጎናጸፊያ", "AVAILABLE"),
        ("TS-001", "ጸናጽል", "የመዳብ ጸናጽል", "AVAILABLE"),
        ("MQ-001", "መቋሚያ", "የእንጨት መቋሚያ", "AVAILABLE"),
    ]
    for code, category_name, description, item_status in items:
        Item.objects.get_or_create(code=code, defaults={"category": cat_objects[category_name], "description": description, "status": item_status, "note": "እጥበት ያስፈልገዋል" if item_status == "LAUNDRY" else ""})


class Migration(migrations.Migration):
    dependencies = [("inventory", "0001_initial")]
    operations = [migrations.RunPython(seed, migrations.RunPython.noop)]
