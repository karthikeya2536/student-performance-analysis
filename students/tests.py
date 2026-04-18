from django.core.files.uploadedfile import SimpleUploadedFile
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework import status
from rest_framework.test import APITestCase

from .models import Student


@override_settings(SECURE_SSL_REDIRECT=False)
class StudentApiTests(APITestCase):
	@classmethod
	def setUpTestData(cls):
		Student.objects.bulk_create(
			[
				Student(
					name='Alice',
					gender='Female',
					hours_studied=12.0,
					attendance=88.0,
					previous_score=81,
					marks=84.5,
				),
				Student(
					name='Bob',
					gender='Male',
					hours_studied=6.5,
					attendance=62.0,
					previous_score=58,
					marks=55.0,
				),
				Student(
					name='Charlie',
					gender='Male',
					hours_studied=8.0,
					attendance=72.0,
					previous_score=68,
					marks=None,
					score_source=Student.SCORE_SOURCE_PREDICTED,
				),
			]
		)

	def setUp(self):
		user_model = get_user_model()
		self.staff_user = user_model.objects.create_user(
			username='staffuser',
			email='staff@example.com',
			password='StrongPass123!',
			is_staff=True,
		)
		self.client.force_authenticate(user=self.staff_user)

	def test_health_endpoint(self):
		response = self.client.get('/api/health/')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data['status'], 'ok')
		self.assertEqual(response.data['total_students'], 3)

	def test_summary_endpoint(self):
		response = self.client.get('/api/students-summary/')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data['total_students'], 3)
		self.assertEqual(response.data['pending_students'], 1)
		self.assertIn('averages', response.data)

	def test_students_list_pagination_and_search(self):
		response = self.client.get('/api/students-list/?page=1&page_size=2&search=ali')

		self.assertEqual(response.status_code, status.HTTP_200_OK)
		self.assertEqual(response.data['count'], 1)
		self.assertEqual(len(response.data['results']), 1)
		self.assertEqual(response.data['results'][0]['name'], 'Alice')

	def test_create_student_validation_error(self):
		payload = {
			'name': 'Validation Case',
			'gender': 'Female',
			'hours_studied': 10,
			'attendance': 150,
			'previous_score': 88,
			'marks': 91,
		}

		response = self.client.post('/api/students/', payload, format='json')

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('attendance', response.data)

	def test_upload_rejects_invalid_file_extension(self):
		file_obj = SimpleUploadedFile(
			'students.txt',
			b'name,gender,hours_studied,attendance,previous_score,marks\n',
			content_type='text/plain',
		)

		response = self.client.post('/api/upload-file/', {'file': file_obj}, format='multipart')

		self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
		self.assertIn('error', response.data)

	def test_auto_prediction_for_repeated_student_entries(self):
		Student.objects.bulk_create(
			[
				Student(
					name='Diana',
					gender='Female',
					hours_studied=10.0,
					attendance=90.0,
					previous_score=80,
					marks=86.0,
				),
				Student(
					name='Evan',
					gender='Male',
					hours_studied=7.5,
					attendance=74.0,
					previous_score=66,
					marks=62.0,
				),
				Student(
					name='Fatima',
					gender='Female',
					hours_studied=13.0,
					attendance=93.0,
					previous_score=88,
					marks=91.0,
				),
			]
		)

		first_payload = {
			'name': 'Student X',
			'gender': 'Male',
			'hours_studied': 9.0,
			'attendance': 82.0,
			'previous_score': 75,
			'marks': None,
		}
		first_response = self.client.post('/api/students/', first_payload, format='json')

		self.assertEqual(first_response.status_code, status.HTTP_201_CREATED)
		self.assertIsNotNone(first_response.data['marks'])
		self.assertEqual(first_response.data['score_source'], Student.SCORE_SOURCE_PREDICTED)

		second_payload = {
			'name': 'Student X',
			'gender': 'Male',
			'hours_studied': 9.5,
			'attendance': 84.0,
			'previous_score': 82,
			'marks': None,
		}
		second_response = self.client.post('/api/students/', second_payload, format='json')

		self.assertEqual(second_response.status_code, status.HTTP_201_CREATED)
		self.assertIsNotNone(second_response.data['marks'])
		self.assertEqual(second_response.data['score_source'], Student.SCORE_SOURCE_PREDICTED)

		student_x_rows = Student.objects.filter(name='Student X').order_by('id')
		self.assertEqual(student_x_rows.count(), 2)
		self.assertTrue(all(row.marks is not None for row in student_x_rows))
		self.assertTrue(all(row.score_source == Student.SCORE_SOURCE_PREDICTED for row in student_x_rows))
