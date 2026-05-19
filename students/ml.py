import numpy as np
import pandas as pd

# Heavy ML libraries are imported lazily inside functions to avoid high memory
# usage during application startup (prevents worker OOMs on constrained hosts).

from .models import Student

MIN_MANUAL_LABELS = 5
MIN_MARK = 0.0
MAX_MARK = 100.0

NUMERIC_FEATURES = [
    'hours_studied',
    'attendance',
    'previous_score',
    'prior_mark',
    'prior_previous_score',
    'previous_delta',
    'previous_vs_prior_gap',
]
CATEGORICAL_FEATURES = ['gender']
FEATURE_COLUMNS = NUMERIC_FEATURES + CATEGORICAL_FEATURES


def _normalize_name(name):
    return ' '.join(str(name).lower().strip().split())


def _build_feature_rows(students):
    history = {}
    rows = []

    for student in students:
        key = _normalize_name(student.name)
        prior = history.get(key)

        if prior is None:
            prior_mark = np.nan
            prior_previous_score = np.nan
            previous_delta = 0.0
            previous_vs_prior_gap = 0.0
        else:
            prior_mark = float(prior['marks'])
            prior_previous_score = float(prior['previous_score'])
            previous_delta = float(student.previous_score - prior_previous_score)
            previous_vs_prior_gap = float(student.previous_score - prior_mark)

        rows.append(
            {
                'student_id': student.id,
                'hours_studied': float(student.hours_studied),
                'attendance': float(student.attendance),
                'previous_score': float(student.previous_score),
                'prior_mark': prior_mark,
                'prior_previous_score': prior_previous_score,
                'previous_delta': previous_delta,
                'previous_vs_prior_gap': previous_vs_prior_gap,
                'gender': str(student.gender).strip() or 'Unknown',
                'marks': None if student.marks is None else float(student.marks),
                'score_source': student.score_source,
            }
        )

        if student.marks is not None:
            history[key] = {
                'marks': float(student.marks),
                'previous_score': float(student.previous_score),
            }

    return rows


def _build_preprocessor():
    # Lazy imports
    from sklearn.compose import ColumnTransformer
    from sklearn.impute import SimpleImputer
    from sklearn.pipeline import Pipeline
    from sklearn.preprocessing import OneHotEncoder, StandardScaler

    numeric_transformer = Pipeline(
        [
            ('imputer', SimpleImputer(strategy='median', keep_empty_features=True)),
            ('scaler', StandardScaler()),
        ]
    )
    categorical_transformer = Pipeline(
        [
            ('imputer', SimpleImputer(strategy='most_frequent')),
            ('onehot', OneHotEncoder(handle_unknown='ignore')),
        ]
    )

    return ColumnTransformer(
        transformers=[
            ('num', numeric_transformer, NUMERIC_FEATURES),
            ('cat', categorical_transformer, CATEGORICAL_FEATURES),
        ]
    )


def _build_pipeline(estimator):
    # Lazy import to keep startup light
    from sklearn.pipeline import Pipeline

    return Pipeline(
        [
            ('preprocess', _build_preprocessor()),
            ('model', estimator),
        ]
    )


def _fit_best_model(X, y):
    # Lazy imports for heavy sklearn modules
    from sklearn.ensemble import GradientBoostingRegressor, RandomForestRegressor
    from sklearn.linear_model import Ridge
    from sklearn.model_selection import KFold, cross_val_score

    candidates = {
        'ridge': Ridge(alpha=1.0),
        'gradient_boosting': GradientBoostingRegressor(random_state=42),
        'random_forest': RandomForestRegressor(
            n_estimators=250,
            min_samples_leaf=2,
            random_state=42,
        ),
    }

    if len(X) < 3:
        return None

    if len(X) < 5:
        fallback = _build_pipeline(candidates['random_forest'])
        fallback.fit(X, y)
        return fallback

    cv_splits = min(5, len(X))
    cv = KFold(n_splits=cv_splits, shuffle=True, random_state=42)

    best_pipeline = None
    best_score = float('-inf')

    for estimator in candidates.values():
        pipeline = _build_pipeline(estimator)
        try:
            scores = cross_val_score(
                pipeline,
                X,
                y,
                scoring='neg_mean_absolute_error',
                cv=cv,
            )
        except Exception:
            continue

        score = float(scores.mean())
        if score > best_score:
            best_score = score
            best_pipeline = pipeline

    if best_pipeline is None:
        return None

    best_pipeline.fit(X, y)
    return best_pipeline


def _predict_with_history(model):
    students = list(Student.objects.all().order_by('id'))
    if not students:
        return 0

    history = {}
    updates = []

    for student in students:
        key = _normalize_name(student.name)
        prior = history.get(key)

        if prior is None:
            prior_mark = np.nan
            prior_previous_score = np.nan
            previous_delta = 0.0
            previous_vs_prior_gap = 0.0
        else:
            prior_mark = float(prior['marks'])
            prior_previous_score = float(prior['previous_score'])
            previous_delta = float(student.previous_score - prior_previous_score)
            previous_vs_prior_gap = float(student.previous_score - prior_mark)

        should_predict = (
            student.marks is None
            or student.score_source == Student.SCORE_SOURCE_PREDICTED
        )

        if should_predict:
            input_df = pd.DataFrame(
                [
                    {
                        'hours_studied': float(student.hours_studied),
                        'attendance': float(student.attendance),
                        'previous_score': float(student.previous_score),
                        'prior_mark': prior_mark,
                        'prior_previous_score': prior_previous_score,
                        'previous_delta': previous_delta,
                        'previous_vs_prior_gap': previous_vs_prior_gap,
                        'gender': str(student.gender).strip() or 'Unknown',
                    }
                ]
            )
            predicted = float(model.predict(input_df)[0])
            bounded = round(max(MIN_MARK, min(MAX_MARK, predicted)), 2)

            if (
                student.marks != bounded
                or student.score_source != Student.SCORE_SOURCE_PREDICTED
            ):
                student.marks = bounded
                student.score_source = Student.SCORE_SOURCE_PREDICTED
                updates.append(student)

            current_mark = bounded
        else:
            current_mark = float(student.marks)

        history[key] = {
            'marks': current_mark,
            'previous_score': float(student.previous_score),
        }

    if updates:
        Student.objects.bulk_update(updates, ['marks', 'score_source'])

    return len(updates)


def train_and_predict():
    scored_students = list(Student.objects.exclude(marks__isnull=True).order_by('id'))
    if not scored_students:
        return {
            'trained': False,
            'reason': 'no_scored_records',
            'manual_labels': 0,
        }

    rows = _build_feature_rows(scored_students)
    df = pd.DataFrame(rows)

    train_df = df[df['score_source'] == Student.SCORE_SOURCE_MANUAL].copy()
    manual_labels = len(train_df)

    if manual_labels < MIN_MANUAL_LABELS:
        return {
            'trained': False,
            'reason': 'insufficient_manual_labels',
            'manual_labels': manual_labels,
        }

    X = train_df[FEATURE_COLUMNS]
    y = train_df['marks'].astype(float)

    model = _fit_best_model(X, y)
    if model is None:
        return {
            'trained': False,
            'reason': 'model_selection_failed',
            'manual_labels': manual_labels,
        }

    updated_predictions = _predict_with_history(model)

    return {
        'trained': True,
        'manual_labels': manual_labels,
        'updated_predictions': updated_predictions,
    }
