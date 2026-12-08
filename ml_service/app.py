
from flask import Flask, request, jsonify
import joblib
import pandas as pd
from pathlib import Path
from datetime import date

app = Flask(__name__)

MODEL_PATH = Path(__file__).resolve().parent / "demand_model.pkl"
model = joblib.load(MODEL_PATH)

DATA_NOTE = (
    "Demo prediction based on synthetic training data. "
    "Not validated against real NGO demand history."
)


@app.route("/health", methods=["GET"])
def health():
    return jsonify({
        "status": "running",
        "model": "Random Forest",
        "predictionMode": "demo",
        "realDataValidated": False,
        "dataNote": DATA_NOTE
    })


@app.route("/predict", methods=["POST"])
def predict():
    data = request.get_json(silent=True) or {}

    food_name = data.get("foodName")
    unit = data.get("unit")
    required_date = data.get("requiredDate")

    if not food_name or not unit or not required_date:
        return jsonify({
            "error": "foodName, unit and requiredDate are required"
        }), 400

    try:
        parsed_date = date.fromisoformat(required_date)
    except (TypeError, ValueError):
        return jsonify({
            "error": "requiredDate must use YYYY-MM-DD format"
        }), 400

    features = pd.DataFrame([{
        "food_name": str(food_name).strip().lower(),
        "unit": str(unit).strip().lower(),
        "day_of_week": parsed_date.weekday(),
        "month": parsed_date.month
    }])

    prediction = float(model.predict(features)[0])

    return jsonify({
        "foodName": food_name,
        "unit": unit,
        "requiredDate": required_date,
        "predictedQuantity": round(max(0, prediction), 2),
        "predictionMode": "demo",
        "realDataValidated": False,
        "dataNote": DATA_NOTE
    })


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5001,
        debug=False
    )
