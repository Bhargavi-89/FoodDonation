
import pandas as pd
import numpy as np
import joblib
import json

from pathlib import Path
from sklearn.ensemble import RandomForestRegressor

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    classification_report,
    confusion_matrix
)


BASE_DIR = Path(__file__).resolve().parent

DATA_FILE = BASE_DIR / "synthetic_ngo_demand.csv"
MODEL_FILE = BASE_DIR / "synthetic_ngo_model.pkl"
METRICS_FILE = BASE_DIR / "synthetic_ngo_metrics.json"


FEATURES = [
    "previousWeekDemand",
    "previous2WeekDemand",
    "previous3WeekAverage",
    "weekNumber",
    "seasonSin",
    "seasonCos"
]


# ==========================================
# DEMAND CLASSIFICATION
# ==========================================

def classify_demand(values):

    return np.where(
        values <= 50, "Low",
        np.where(values <= 100, "Medium", "High")
    )


# ==========================================
# FEATURE PREPARATION
# ==========================================

def prepare_features(df):

    df = df.copy()

    dates = pd.to_datetime(df["weekStart"])

    week_number = dates.dt.isocalendar().week.astype(int)

    df["weekNumber"] = week_number

    df["seasonSin"] = np.sin(
        2 * np.pi * df["weekNumber"] / 52
    )

    df["seasonCos"] = np.cos(
        2 * np.pi * df["weekNumber"] / 52
    )

    df["previous3WeekAverage"] = (
        df["totalPeopleToFeed"]
        .shift(1)
        .rolling(window=3)
        .mean()
    )

    df = df.dropna(
        subset=FEATURES + ["totalPeopleToFeed"]
    )

    return df.reset_index(drop=True)


# ==========================================
# RANDOM FOREST REGRESSION MODEL
# ==========================================

def get_model():

    return RandomForestRegressor(
        n_estimators=200,
        max_features=1.0,
        min_samples_leaf=2,
        random_state=42
    )


# ==========================================
# MAIN FUNCTION
# ==========================================

def main():

    df = pd.read_csv(DATA_FILE)

    df = prepare_features(df)

    X = df[FEATURES]

    y = df["totalPeopleToFeed"]

    test_size = int(np.ceil(len(df) * 0.20))

    X_train = X.iloc[:-test_size]
    X_test = X.iloc[-test_size:]

    y_train = y.iloc[:-test_size]
    y_test = y.iloc[-test_size:]

    print("\nSYNTHETIC NGO DEMAND PREDICTION")
    print("--------------------------------")

    print("Model: Random Forest Regression")

    print("Total usable records:", len(df))

    print("Training records:", len(X_train))

    print("Testing records:", len(X_test))


    # ======================================
    # TRAIN RANDOM FOREST MODEL
    # ======================================

    model = get_model()

    model.fit(X_train, y_train)

    predictions = model.predict(X_test)


    # ======================================
    # CLASSIFICATION METRICS
    # ======================================

    actual = classify_demand(y_test)

    predicted = classify_demand(predictions)

    accuracy = accuracy_score(
        actual, predicted
    )

    precision = precision_score(
        actual,
        predicted,
        average="weighted",
        zero_division=0
    )

    recall = recall_score(
        actual,
        predicted,
        average="weighted",
        zero_division=0
    )

    f1 = f1_score(
        actual,
        predicted,
        average="weighted",
        zero_division=0
    )


    # ======================================
    # TRAIN FINAL MODEL USING ALL RECORDS
    # ======================================

    final_model = get_model()

    final_model.fit(X, y)

    joblib.dump(
        final_model,
        MODEL_FILE
    )


    # ======================================
    # SAVE EVALUATION METRICS
    # ======================================

    metrics = {

        "model": "Random Forest Regression",

        "dataSource": "Synthetic data",

        "totalSamples": len(df),

        "trainingSamples": len(X_train),

        "testSamples": len(X_test),

        "Accuracy": round(
            float(accuracy * 100), 2
        ),

        "Precision": round(
            float(precision * 100), 2
        ),

        "Recall": round(
            float(recall * 100), 2
        ),

        "F1_Score": round(
            float(f1 * 100), 2
        )

    }


    with open(
        METRICS_FILE, "w"
    ) as file:

        json.dump(
            metrics,
            file,
            indent=4
        )


    # ======================================
    # DISPLAY RESULTS
    # ======================================

    print("\nNGO DEMAND PREDICTION EVALUATION")

    print("--------------------------------")

    print(
        json.dumps(metrics, indent=4)
    )


    print("\nCLASSIFICATION REPORT")

    print(
        classification_report(
            actual,
            predicted,
            labels=["Low", "Medium", "High"],
            zero_division=0
        )
    )


    print("\nCONFUSION MATRIX")

    print(
        confusion_matrix(
            actual,
            predicted,
            labels=["Low", "Medium", "High"]
        )
    )


    print("\nModel saved:", MODEL_FILE)

    print("Metrics saved:", METRICS_FILE)


# ==========================================
# EXECUTION
# ==========================================

if __name__ == "__main__":

    main()
