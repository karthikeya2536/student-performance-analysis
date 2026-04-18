from rest_framework import serializers
from .models import Student

class StudentSerializer(serializers.ModelSerializer):
    class Meta:
        model = Student
        fields = "__all__"
        read_only_fields = ("score_source",)

    def create(self, validated_data):
        marks = validated_data.get("marks")
        validated_data["score_source"] = (
            Student.SCORE_SOURCE_MANUAL
            if marks is not None
            else Student.SCORE_SOURCE_PREDICTED
        )
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if "marks" in validated_data:
            validated_data["score_source"] = (
                Student.SCORE_SOURCE_MANUAL
                if validated_data["marks"] is not None
                else Student.SCORE_SOURCE_PREDICTED
            )
        return super().update(instance, validated_data)

    def validate_name(self, value):
        cleaned = value.strip()
        if not cleaned:
            raise serializers.ValidationError("Name is required.")
        return cleaned

    def validate_hours_studied(self, value):
        if value < 0 or value > 24:
            raise serializers.ValidationError("Hours studied must be between 0 and 24.")
        return value

    def validate_attendance(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("Attendance must be between 0 and 100.")
        return value

    def validate_previous_score(self, value):
        if value < 0 or value > 100:
            raise serializers.ValidationError("Previous score must be between 0 and 100.")
        return value

    def validate_marks(self, value):
        if value is not None and (value < 0 or value > 100):
            raise serializers.ValidationError("Marks must be between 0 and 100.")
        return value