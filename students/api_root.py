from rest_framework.response import Response
from rest_framework.decorators import api_view
from rest_framework.reverse import reverse

@api_view(['GET'])
def api_root(request, format=None):
    return Response({
        'students': reverse('student-list', request=request, format=format),
        'students-summary': reverse('student_summary_api', request=request, format=format),
        'health': reverse('health_check_api', request=request, format=format),
        'upload-file': reverse('api-upload', request=request, format=format),
    })
