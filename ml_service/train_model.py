
import pandas as pd
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import OneHotEncoder
from sklearn.compose import ColumnTransformer
from sklearn.pipeline import Pipeline
from pathlib import Path
import joblib

folder = Path(__file__).resolve().parent
data_file = folder / "prepared_food_requests.csv"
model_file = folder / "demand_model.pkl"

# Require enough genuine records before training.
MIN_RECORDS = 30

if not data_file.exists():
    print("Prepared CSV not found.")
    print("Run export_requests.py and prepare_data.py first.")
    raise SystemExit(1)

df = pd.read_csv(data_file)

required_columns = [
    "foodName",
    "unit",
    "quantity",
    "requiredDate",
    "dataType",
    "needsReview"
]

missing = [col for col in required_columns if col not in df.columns]

if missing:
    print("Required columns are missing:", missing)
    print("Run prepare_data.py again.")
    raise SystemExit(1)

# Exclude test data, unknown data and invalid requests.
df = df[
    df["dataType"].astype(str).str.lower().eq("genuine")
    & df["needsReview"].astype(str).str.lower().isin(
        ["false", "0"]
    )
].copy()

df["quantity"] = pd.to_numeric(df["quantity"], errors="coerce")
df["requiredDate"] = pd.to_datetime(
    df["requiredDate"], errors="coerce", utc=True
)

df = df.dropna(
    subset=["foodName", "unit", "quantity", "requiredDate"]
)

df["food_name"] = df["foodName"].astype(str).str.strip().str.lower()
df["unit"] = df["unit"].astype(str).str.strip().str.lower()
df["day_of_week"] = df["requiredDate"].dt.dayofweek
df["month"] = df["requiredDate"].dt.month

df = df[
    (df["food_name"] != "")
    & (df["unit"] != "")
    & (df["quantity"] > 0)
].copy()

print("Genuine valid request records:", len(df))

if len(df) < MIN_RECORDS:
    print(
        f"Training stopped: at least {MIN_RECORDS} "
        "genuine valid requests are required."
    )
    print("No model was trained and the existing model was not changed.")
    raise SystemExit(0)

features = ["food_name", "unit", "day_of_week", "month"]
target = "quantity"

X = df[features]
y = df[target]

preprocessor = ColumnTransformer([
    (
        "categorical",
        OneHotEncoder(handle_unknown="ignore"),
        ["food_name", "unit"]
    ),
    (
        "date",
        "passthrough",
        ["day_of_week", "month"]
    )
])

model = Pipeline([
    ("preprocessor", preprocessor),
    (
        "regressor",
        RandomForestRegressor(
            n_estimators=100,
            random_state=42
        )
    )
])

# Train only on genuine requested quantities.
model.fit(X, y)

# Save only after the genuine-data checks pass.
joblib.dump(model, model_file)

print("Model trained using genuine food-request data.")
print("Target: requested quantity")
print("Training records:", len(df))
print("Model saved to:", model_file)
# Prepare a separate dataset for future-demand forecasting.
forecast_df = df[
    (df["dataType"] == "genuine")
    & (~df["needsReview"])
].copy()

forecast_df = forecast_df.dropna(
    subset=["ngo", "foodName", "unit", "createdAt", "quantity"]
)

forecast_df = forecast_df[
    forecast_df["quantity"] > 0
].copy()

# Use the date when the request was created.
forecast_df["requestDate"] = forecast_df["createdAt"].dt.floor("D")

# Aggregate demand by NGO, food, unit, and date.
daily_demand = (
    forecast_df.groupby(
        ["ngo", "foodName", "unit", "requestDate"],
        as_index=False
    )["quantity"]
    .sum()
)

forecast_file = folder / "daily_food_demand.csv"
daily_demand.to_csv(forecast_file, index=False)

print("\nDaily forecasting dataset saved to:", forecast_file)
print(daily_demand.to_string(index=False))