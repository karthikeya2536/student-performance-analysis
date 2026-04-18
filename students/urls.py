from django.urls import path, include
from rest_framework.routers import DefaultRouter
from .views import (
    StudentViewSet,
    UploadExcelFile,
    upload_page,
    student_summary_api,
    health_check_api,
)
from .api_root import api_root  # import your new root view
from students import views

router = DefaultRouter()
router.register(r'students', StudentViewSet)

urlpatterns = [
    path("", api_root),  # use custom api root here to show upload endpoint too
    path("health/", health_check_api, name="health_check_api"),
    path("upload/", upload_page, name="upload"),  # optional HTML upload form
    path("", include(router.urls)),               # /students/ API endpoints
    path("upload-file/", UploadExcelFile.as_view(), name="api-upload"),
    path('students-list/', views.student_list_api, name='student_list_api'),
    path('students-summary/', student_summary_api, name='student_summary_api'),
]
