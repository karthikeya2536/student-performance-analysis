from django.db import models


class Student(models.Model):
    SCORE_SOURCE_MANUAL = 'manual'
    SCORE_SOURCE_PREDICTED = 'predicted'
    SCORE_SOURCE_CHOICES = [
        (SCORE_SOURCE_MANUAL, 'Manual'),
        (SCORE_SOURCE_PREDICTED, 'Predicted'),
    ]

    name = models.CharField( max_length=50)
    gender = models.CharField(max_length=50)
    hours_studied = models.FloatField()
    attendance = models.FloatField()
    previous_score = models.IntegerField()
    marks = models.FloatField(null=True, blank=True)
    score_source = models.CharField(
        max_length=12,
        choices=SCORE_SOURCE_CHOICES,
        default=SCORE_SOURCE_MANUAL,
    )

    def __str__(self):
        return self.name

