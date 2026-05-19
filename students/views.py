from rest_framework import viewsets
from rest_framework.views import APIView
from rest_framework.response import Response
from rest_framework import status
import pandas as pd
from django.conf import settings
from django.core.paginator import EmptyPage, Paginator
from django.db.models import Avg, Count, Q
from django.db import transaction
from .models import Student
from .serializers import StudentSerializer
from django.views.decorators.csrf import csrf_exempt
from django.utils.decorators import method_decorator
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import AllowAny
from .permissions import SchoolDataWritePermission
from django.contrib.auth.decorators import login_required
from django.shortcuts import render, redirect
from django.contrib.auth import logout
from django.contrib.auth.views import LoginView

def home(request):
    return render(request, 'students/home.html')


@api_view(['GET'])
@permission_classes([AllowAny])
def student_list_api(request):
    queryset = Student.objects.all().order_by('-id')

    search = request.query_params.get('search', '').strip()
    if search:
        queryset = queryset.filter(Q(name__icontains=search) | Q(gender__icontains=search))

    gender = request.query_params.get('gender', '').strip()
    if gender:
        queryset = queryset.filter(gender__iexact=gender)

    try:
        page = int(request.query_params.get('page', 1))
    except ValueError:
        page = 1

    try:
        page_size = int(request.query_params.get('page_size', 20))
    except ValueError:
        page_size = 20

    page = max(page, 1)
    page_size = max(1, min(page_size, 100))

    paginator = Paginator(queryset, page_size)

    try:
        current_page = paginator.page(page)
    except EmptyPage:
        current_page = paginator.page(paginator.num_pages) if paginator.num_pages else []

    if paginator.num_pages:
        serialized = StudentSerializer(current_page.object_list, many=True)
        results = serialized.data
        current_page_number = current_page.number
    else:
        results = []
        current_page_number = 1

    return Response(
        {
            'count': paginator.count,
            'page': current_page_number,
            'page_size': page_size,
            'num_pages': paginator.num_pages,
            'results': results,
        }
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def student_summary_api(request):
    students = Student.objects.all()
    scored_students = students.exclude(marks__isnull=True)

    total_students = students.count()
    scored_count = scored_students.count()
    pending_count = total_students - scored_count

    averages = scored_students.aggregate(
        average_marks=Avg('marks'),
        average_attendance=Avg('attendance'),
        average_hours_studied=Avg('hours_studied'),
        average_previous_score=Avg('previous_score'),
    )

    pass_count = scored_students.filter(marks__gte=40).count()
    pass_rate = round((pass_count / scored_count) * 100, 2) if scored_count else 0.0
    excellence_count = scored_students.filter(marks__gte=75).count()
    at_risk_count = students.filter(Q(marks__lt=50) | Q(attendance__lt=60)).count()

    gender_distribution = list(
        students.values('gender').annotate(count=Count('id')).order_by('gender')
    )

    attendance_bands = {
        'below_60': students.filter(attendance__lt=60).count(),
        'between_60_75': students.filter(attendance__gte=60, attendance__lt=75).count(),
        'between_75_90': students.filter(attendance__gte=75, attendance__lt=90).count(),
        'above_90': students.filter(attendance__gte=90).count(),
    }

    top_students = list(
        scored_students.order_by('-marks', '-attendance').values(
            'id', 'name', 'marks', 'attendance'
        )[:5]
    )

    def to_float(value):
        return round(float(value), 2) if value is not None else 0.0

    return Response(
        {
            'total_students': total_students,
            'scored_students': scored_count,
            'pending_students': pending_count,
            'pass_rate': pass_rate,
            'excellence_count': excellence_count,
            'at_risk_count': at_risk_count,
            'averages': {
                'marks': to_float(averages['average_marks']),
                'attendance': to_float(averages['average_attendance']),
                'hours_studied': to_float(averages['average_hours_studied']),
                'previous_score': to_float(averages['average_previous_score']),
            },
            'gender_distribution': gender_distribution,
            'attendance_bands': attendance_bands,
            'top_students': top_students,
        }
    )


@api_view(['GET'])
@permission_classes([AllowAny])
def health_check_api(request):
    total_students = Student.objects.count()
    scored_students = Student.objects.exclude(marks__isnull=True).count()

    return Response(
        {
            'status': 'ok',
            'service': 'EduPredict API',
            'total_students': total_students,
            'scored_students': scored_students,
        }
    )

@login_required
def student_list(request):
    students = Student.objects.all()
    return render(request, 'students/student_list.html', {'students': students})


@login_required
def upload_page(request):
    return render(request, 'students/upload.html')


def logout_view(request):
    logout(request)
    return redirect('/')   # or redirect('home') if you have name="home"

class CustomLoginView(LoginView):
    template_name = 'login.html'

    def dispatch(self, request, *args, **kwargs):
        if request.user.is_authenticated:
            return redirect('/api/')
        return super().dispatch(request, *args, **kwargs)

    def get_success_url(self):
        return '/api/'



class StudentViewSet(viewsets.ModelViewSet):
    queryset = Student.objects.all().order_by('-id')
    serializer_class = StudentSerializer
    permission_classes = [SchoolDataWritePermission]

    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        student = serializer.save()

        # Import and run training lazily to avoid heavy imports at module import time
        from .ml import train_and_predict
        train_and_predict()
        student.refresh_from_db()

        response_serializer = self.get_serializer(student)
        headers = self.get_success_headers(response_serializer.data)
        return Response(response_serializer.data, status=status.HTTP_201_CREATED, headers=headers)

    def perform_update(self, serializer):
        serializer.save()
        from .ml import train_and_predict
        train_and_predict()

    def perform_destroy(self, instance):
        super().perform_destroy(instance)
        from .ml import train_and_predict
        train_and_predict()

@method_decorator(csrf_exempt, name='dispatch')
class UploadExcelFile(APIView):
    permission_classes = [SchoolDataWritePermission]

    def get(self, request):
        # Render HTML page
        return render(request, 'students/upload.html')
    
    def post(self, request):
        file = request.FILES.get('file')


        # file validation
        if not file:
            return Response(
                {"error" : "No File Uploaded"},
                status=status.HTTP_400_BAD_REQUEST
            )
        if not file.name.lower().endswith(('.xls', '.xlsx', '.csv')):
            return Response(
                {'error' : 'Only Excel (.xls or .xslx) or CSV (.csv) files are allowed'},
                status=status.HTTP_400_BAD_REQUEST
            )
        
        
        try:
            # read file (csv or excel)
            if file.name.lower().endswith('.csv'):
                df = pd.read_csv(file)
            else:
                df = pd.read_excel(file)

            df.columns = [str(column).strip().lower() for column in df.columns]
        
            required_columns = {
                "name",
                "gender",
                "hours_studied",
                "attendance",
                "previous_score",
                "marks"
            }

            # Validate columns
            missing_columns = required_columns - set(df.columns)
            if missing_columns:
                return Response(
                    {
                        'error' : 'invalid file format',
                        "missing_columns" : list(missing_columns)
                    },
                    status=status.HTTP_400_BAD_REQUEST
                    )
            

            # Handle Empty Dataframe
            if df.empty:
                return Response(
                    {
                        "error" : "Uploaded file cotains no data"
                    },status=status.HTTP_400_BAD_REQUEST
                )

            max_rows = max(1, int(getattr(settings, 'EDUPREDICT_MAX_UPLOAD_ROWS', 5000)))
            if len(df) > max_rows:
                return Response(
                    {
                        'error': 'File exceeds maximum allowed rows',
                        'max_rows': max_rows,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            replace_upload = str(request.query_params.get('replace', 'false')).lower() in (
                '1', 'true', 'yes', 'on'
            )
            if replace_upload and not getattr(
                settings, 'EDUPREDICT_ALLOW_REPLACE_UPLOAD', False
            ):
                return Response(
                    {
                        'error': 'Replace upload is disabled',
                        'details': 'Set EDUPREDICT_ALLOW_REPLACE_UPLOAD=true to enable',
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )
            
            def to_scalar(value):
                if hasattr(value, 'item'):
                    return value.item()
                return value
            


            students_to_create = []
            # save data to db
            for row_index, row in df.iterrows():
                hours_studied = float(to_scalar(row["hours_studied"]))
                attendance = float(to_scalar(row["attendance"]))
                previous_score = int(float(to_scalar(row["previous_score"])))
                marks = None if pd.isna(row['marks']) else float(to_scalar(row['marks']))

                if hours_studied < 0 or hours_studied > 24:
                    raise ValueError(f"Row {row_index + 2}: hours_studied must be between 0 and 24")
                if attendance < 0 or attendance > 100:
                    raise ValueError(f"Row {row_index + 2}: attendance must be between 0 and 100")
                if previous_score < 0 or previous_score > 100:
                    raise ValueError(f"Row {row_index + 2}: previous_score must be between 0 and 100")
                if marks is not None and (marks < 0 or marks > 100):
                    raise ValueError(f"Row {row_index + 2}: marks must be between 0 and 100")

                students_to_create.append(
                    Student(
                        name = str(row["name"]).strip(),
                        gender = str(row["gender"]).strip(),
                        hours_studied = hours_studied,
                        attendance = attendance,
                        previous_score = previous_score,
                        marks = marks,
                        score_source = (
                            Student.SCORE_SOURCE_MANUAL
                            if marks is not None
                            else Student.SCORE_SOURCE_PREDICTED
                        )

                    )
                )
            
            with transaction.atomic():
                if replace_upload:
                    Student.objects.all().delete()
                Student.objects.bulk_create(students_to_create)

            # ML Training and prediction (lazy import)
            from .ml import train_and_predict
            train_and_predict()

            return Response({
                "message": "File uploaded and analyzed successfully",
                "count": len(students_to_create)
            }, status=status.HTTP_201_CREATED)
            
        except pd.errors.EmptyDataError:
            return Response(
                {"error": "Uploaded file is empty"},
                status= status.HTTP_400_BAD_REQUEST
            )
        except ValueError as e:
            return Response(
                {"error": "Invalid datatype in file",
                 "details":str(e)
                },
                status=status.HTTP_400_BAD_REQUEST
            )
        except Exception as e:
            # Catch-all (DB / ML / unknown errors)
            return Response(
                {
                    "error":"Something went wrong while processing the file",
                    "details" : str(e)
                },
                status=status.HTTP_400_BAD_REQUEST
            )
