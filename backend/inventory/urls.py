from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import CategoryViewSet, RoleViewSet, ItemViewSet, LoanViewSet, HistoryViewSet, AppPhotoViewSet, unlock

router = DefaultRouter()
router.register("categories", CategoryViewSet)
router.register("roles", RoleViewSet)
router.register("items", ItemViewSet)
router.register("loans", LoanViewSet)
router.register("history", HistoryViewSet)
router.register("photos", AppPhotoViewSet)

urlpatterns = [
    path("unlock/", unlock),
    path("", include(router.urls)),
]
