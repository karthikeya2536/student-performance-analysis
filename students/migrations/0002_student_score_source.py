from django.db import migrations, models


class Migration(migrations.Migration):

    dependencies = [
        ('students', '0001_initial'),
    ]

    operations = [
        migrations.AddField(
            model_name='student',
            name='score_source',
            field=models.CharField(
                choices=[('manual', 'Manual'), ('predicted', 'Predicted')],
                default='manual',
                max_length=12,
            ),
        ),
    ]
