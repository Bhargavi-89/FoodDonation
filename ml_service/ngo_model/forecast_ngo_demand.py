
import pandas as pd
import joblib
from pathlib import Path
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error, mean_squared_error, r2_score
import numpy as np
import json

BASE_DIR = Path(__file__).resolve().parent

INPUT_FILE = BASE_DIR / "ngo_forecast_features.csv"
MODEL_FILE = BASE_DIR / "ngo_demand_model.pkl"
METRICS_FILE = BASE_DIR / "ngo_model_metrics.json"

FEATURES = ["previousWeekDemand", "previous2WeekDemand"]
MINIMUM_SAMPLES = 6


def main():

    if not INPUT_FILE.exists():
        print("Forecast features file not found.")
        return

    df = pd.read_csv(INPUT_FILE)

    df["weekStart"] = pd.to_datetime(
        df["weekStart"], errors="coerce", utc=True
    )

    for column in FEATURES + ["totalPeopleToFeed"]:
        df[column] = pd.to_numeric(df[column], errors="coerce")

    df = df.dropna(
        subset=["weekStart", "totalPeopleToFeed"]
    ).sort_values("weekStart")

    training_data = df.dropna(
        subset=FEATURES + ["totalPeopleToFeed"]
    )

    print("\nNGO Demand ML Training")
    print("----------------------")
    print("Weekly records:", len(df))
    print("Usable training samples:", len(training_data))

    if len(training_data) < MINIMUM_SAMPLES:
        print("\nML model not trained.")
        print("More genuine weekly demand records are required.")
        print("Minimum required samples:", MINIMUM_SAMPLES)

        if MODEL_FILE.exists():
            MODEL_FILE.unlink()

        if METRICS_FILE.exists():
            METRICS_FILE.unlink()

        return

    X = training_data[FEATURES]
    y = training_data["totalPeopleToFeed"]

    # Use the latest two observations for chronological testing.
    test_size = 2

    X_train = X.iloc[:-test_size]
    X_test = X.iloc[-test_size:]
    y_train = y.iloc[:-test_size]
    y_test = y.iloc[-test_size:]

    if len(X_train) < 3:
        print("Not enough training records for evaluation.")
        return

    evaluation_model = RandomForestRegressor(
        n_estimators=100,
        random_state=42
    )

    evaluation_model.fit(X_train, y_train)

    predictions = evaluation_model.predict(X_test)

    mae = mean_absolute_error(y_test, predictions)
    rmse = np.sqrt(mean_squared_error(y_test, predictions))

    r2 = None
    if len(y_test) >= 2 and len(set(y_test)) > 1:
        r2 = r2_score(y_test, predictions)

    # Train final model using all available training samples.
    final_model = RandomForestRegressor(
        n_estimators=100,
        random_state=42
    )

    final_model.fit(X, y)

    joblib.dump(final_model, MODEL_FILE)

    metrics = {
        "model": "Random Forest Regression",
        "trainingSamples": int(len(training_data)),
        "testSamples": int(len(y_test)),
        "MAE": round(float(mae), 2),
        "RMSE": round(float(rmse), 2),
        "R2": round(float(r2), 2) if r2 is not None else None
    }

    with open(METRICS_FILE, "w") as file:
        json.dump(metrics, file, indent=4)

    print("\nModel trained successfully.")
    print("Model saved:", MODEL_FILE)
    print("\nAccuracy evaluation:")
    print(json.dumps(metrics, indent=4))


if __name__ == "__main__":
    main()
