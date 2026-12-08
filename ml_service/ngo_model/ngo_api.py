
import subprocess
import sys
import json
import joblib
import hashlib
import numpy as np
import pandas as pd

from flask import Flask, jsonify, request
from flask_cors import CORS
from pathlib import Path


app = Flask(__name__)
CORS(app)


BASE_DIR = Path(__file__).resolve().parent


# ==========================================
# REAL NGO DEMAND PREDICTION FILES
# ==========================================

INPUT_FILE = BASE_DIR / "ngo_forecast_features.csv"

PREPARE_SCRIPT = BASE_DIR / "prepare_ngo_data.py"
TRAIN_SCRIPT = BASE_DIR / "forecast_ngo_demand.py"

MODEL_FILE = BASE_DIR / "ngo_demand_model.pkl"
METRICS_FILE = BASE_DIR / "ngo_model_metrics.json"


# Features used by the genuine NGO model
FEATURES = [
    "previousWeekDemand",
    "previous2WeekDemand"
]


MINIMUM_SAMPLES = 6

last_training_signature = None


# ==========================================
# SYNTHETIC MODEL FEATURES
# ==========================================

SYNTHETIC_FEATURES = [
    "previousWeekDemand",
    "previous2WeekDemand",
    "previous3WeekAverage",
    "weekNumber",
    "seasonSin",
    "seasonCos"
]


# ==========================================
# COMMON FUNCTIONS
# ==========================================

def run_script(script):

    subprocess.run(
        [sys.executable, str(script)],
        check=True,
        timeout=60
    )


def train_if_data_changed():

    global last_training_signature

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            "Forecast data file not found."
        )

    file_hash = hashlib.sha256(
        INPUT_FILE.read_bytes()
    ).hexdigest()

    if file_hash != last_training_signature:

        print("Demand data changed. Running ML training...")

        run_script(TRAIN_SCRIPT)

        last_training_signature = file_hash

    else:

        print(
            "Demand data unchanged. Skipping ML training."
        )


def load_ngo_data(ngo_id):

    if not INPUT_FILE.exists():

        raise FileNotFoundError(
            "Forecast data file not found."
        )

    df = pd.read_csv(INPUT_FILE)

    if df.empty:
        return df

    df["ngo"] = (
        df["ngo"].astype(str).str.strip()
    )

    df = df[
        df["ngo"] == str(ngo_id).strip()
    ].copy()

    if df.empty:
        return df

    df["weekStart"] = pd.to_datetime(
        df["weekStart"],
        errors="coerce",
        utc=True
    )

    columns = [
        "totalPeopleToFeed",
        "previousWeekDemand",
        "previous2WeekDemand"
    ]

    for column in columns:

        df[column] = pd.to_numeric(
            df[column],
            errors="coerce"
        )

    df = df.dropna(
        subset=[
            "weekStart",
            "totalPeopleToFeed"
        ]
    )

    return df.sort_values(
        "weekStart"
    ).reset_index(drop=True)


# ==========================================
# HEALTH CHECK API
# ==========================================

@app.route("/health", methods=["GET"])
def health():

    return jsonify({

        "status": "running",

        "service": "NGO Demand Forecast API"

    })


# ==========================================
# REAL NGO DEMAND PREDICTION API
# ==========================================

@app.route("/predict", methods=["GET"])
def predict():

    ngo_id = request.args.get("ngo_id")

    if not ngo_id:

        return jsonify({

            "error": "NGO ID is required"

        }), 400

    try:

        # Refresh genuine NGO demand data
        run_script(PREPARE_SCRIPT)

        df = load_ngo_data(ngo_id)

        if df.empty:

            return jsonify({

                "error": "No demand history found for this NGO."

            }), 404

        # Refresh model and evaluation metrics
        train_if_data_changed()

    except Exception as error:

        print("Forecast error:", error)

        return jsonify({

            "error": "Could not prepare or train NGO demand data."

        }), 500

    latest_week = df["weekStart"].max()

    latest_demand = df.loc[

        df["weekStart"] == latest_week,

        "totalPeopleToFeed"

    ].mean()

    forecast_week = (
        latest_week + pd.Timedelta(days=7)
    )

    # Default baseline prediction
    predicted_demand = round(
        float(latest_demand)
    )

    method = "Latest-week baseline"

    model_status = "Not trained"

    accuracy = None

    note = (

        "Not enough genuine historical data. "

        "Showing the latest-week baseline estimate."

    )

    training_data = df.dropna(

        subset=FEATURES + [
            "totalPeopleToFeed"
        ]

    )

    # Load saved model when sufficient data is available
    if (

        len(training_data) >= MINIMUM_SAMPLES

        and MODEL_FILE.exists()

    ):

        model = joblib.load(MODEL_FILE)

        latest_features = df.iloc[-1:][FEATURES]

        if not latest_features.isnull().any().any():

            predicted_demand = round(

                float(
                    model.predict(latest_features)[0]
                )

            )

            predicted_demand = max(
                0, predicted_demand
            )

            method = "Random Forest Regression"

            model_status = "Trained"

            if METRICS_FILE.exists():

                with open(
                    METRICS_FILE, "r"
                ) as file:

                    accuracy = json.load(file)

            note = (

                "Prediction generated using the saved "

                "Random Forest model. Evaluation metrics "

                "are based on historical data."

            )

    return jsonify({

        "forecastWeek": forecast_week.strftime(
            "%Y-%m-%d"
        ),

        "estimatedPeopleToFeed": predicted_demand,

        "method": method,

        "modelStatus": model_status,

        "accuracyEvaluation": accuracy,

        "availableTrainingSamples": int(
            len(training_data)
        ),

        "minimumRequiredSamples": MINIMUM_SAMPLES,

        "note": note

    })


# ==========================================
# EXPERIMENTAL SYNTHETIC DEMAND PREDICTION
# ==========================================

@app.route("/predict-experimental", methods=["GET"])
def predict_experimental():

    try:

        synthetic_file = (
            BASE_DIR / "synthetic_ngo_demand.csv"
        )

        synthetic_model_file = (
            BASE_DIR / "synthetic_ngo_model.pkl"
        )

        synthetic_metrics_file = (
            BASE_DIR / "synthetic_ngo_metrics.json"
        )

        # Check required files
        if (

            not synthetic_file.exists()

            or not synthetic_model_file.exists()

        ):

            return jsonify({

                "error": "Experimental model files not found."

            }), 404

        # Load synthetic dataset
        df = pd.read_csv(synthetic_file)

        if len(df) < 3:

            return jsonify({

                "error": "Not enough synthetic data for prediction."

            }), 400

        # Prepare date and demand columns
        df["weekStart"] = pd.to_datetime(

            df["weekStart"],

            errors="coerce"

        )

        df["totalPeopleToFeed"] = pd.to_numeric(

            df["totalPeopleToFeed"],

            errors="coerce"

        )

        df = df.dropna(

            subset=[
                "weekStart",
                "totalPeopleToFeed"
            ]

        ).sort_values(

            "weekStart"

        ).reset_index(drop=True)

        if len(df) < 3:

            return jsonify({

                "error": "At least three valid demand records are required."

            }), 400

        # Load the selected trained synthetic model
        model = joblib.load(
            synthetic_model_file
        )

        # ----------------------------------
        # GENERATE SIX INPUT FEATURES
        # ----------------------------------

        # Latest three historical demand values
        latest_three = (
            df["totalPeopleToFeed"].tail(3)
        )

        # Previous week demand
        previous_week_demand = float(
            latest_three.iloc[-1]
        )

        # Previous two weeks demand
        previous2_week_demand = float(
            latest_three.iloc[-2]
        )

        # Average of previous three weeks
        previous3_week_average = float(
            latest_three.mean()
        )

        # Forecast next week
        latest_week = df["weekStart"].iloc[-1]

        forecast_week = (
            latest_week + pd.Timedelta(days=7)
        )

        # Week number
        week_number = int(
            forecast_week.isocalendar().week
        )

        # Seasonal sine feature
        season_sin = np.sin(
            2 * np.pi * week_number / 52
        )

        # Seasonal cosine feature
        season_cos = np.cos(
            2 * np.pi * week_number / 52
        )

        # ----------------------------------
        # PREPARE MODEL INPUT
        # ----------------------------------

        latest_features = pd.DataFrame([{

            "previousWeekDemand":
                previous_week_demand,

            "previous2WeekDemand":
                previous2_week_demand,

            "previous3WeekAverage":
                previous3_week_average,

            "weekNumber":
                week_number,

            "seasonSin":
                season_sin,

            "seasonCos":
                season_cos

        }])

        # Use exact feature order from training
        latest_features = latest_features[
            SYNTHETIC_FEATURES
        ]

        print("\nExperimental prediction input:")

        print(latest_features.to_string(index=False))

        # ----------------------------------
        # GENERATE FORECAST
        # ----------------------------------

        prediction = round(

            float(
                model.predict(latest_features)[0]
            )

        )

        prediction = max(
            0, prediction
        )

        # ----------------------------------
        # LOAD EVALUATION METRICS
        # ----------------------------------

        metrics = None

        if synthetic_metrics_file.exists():

            with open(
                synthetic_metrics_file, "r"
            ) as file:

                metrics = json.load(file)

        selected_model = (

            metrics.get("model", "ML Regression Model")

            if metrics else "ML Regression Model"

        )

        print(
            "\nExperimental predicted demand:",
            prediction
        )

        print(
            "Selected synthetic model:",
            selected_model
        )

        # ----------------------------------
        # API RESPONSE
        # ----------------------------------

        return jsonify({

            "forecastWeek": forecast_week.strftime(
                "%Y-%m-%d"
            ),

            "estimatedPeopleToFeed": prediction,

            "method": "Experimental " + selected_model,

            "modelStatus": "Trained using synthetic data",

            "dataSource": "Synthetic data",

            "accuracyEvaluation": metrics,

            "note": (

                "Experimental prediction using synthetic data. "

                "Not validated against genuine NGO demand."

            )

        })

    except Exception as error:

        print(
            "Experimental forecast error:",
            error
        )

        return jsonify({

            "error": "Could not generate experimental forecast.",

            "details": str(error)

        }), 500


# ==========================================
# START FLASK SERVER
# ==========================================

if __name__ == "__main__":

    app.run(

        host="127.0.0.1",

        port=5003,

        debug=True,

        use_reloader=False

    )
