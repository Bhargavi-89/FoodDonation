
import pandas as pd
from pathlib import Path

folder = Path(__file__).resolve().parent
input_file = folder / "weekly_food_demand.csv"
output_file = folder / "baseline_forecasts.csv"

if not input_file.exists():
    print("weekly_food_demand.csv not found.")
    print("Run prepare_data.py first.")
    raise SystemExit(1)

df = pd.read_csv(input_file)

if df.empty:
    print("No weekly demand data is available.")
    raise SystemExit(1)

df["weekStart"] = pd.to_datetime(
    df["weekStart"], errors="coerce", utc=True
)
df["totalRequested"] = pd.to_numeric(
    df["totalRequested"], errors="coerce"
)

df = df.dropna(
    subset=[
        "weekStart", "ngo", "foodName",
        "unit", "totalRequested"
    ]
)

df = df[df["totalRequested"] >= 0].copy()

forecasts = []

group_cols = ["ngo", "foodName", "unit"]

for (ngo, food, unit), group in df.groupby(group_cols):
    group = group.sort_values("weekStart")

    # Require at least two observed weeks before forecasting.
    if len(group) < 2:
        forecasts.append({
            "ngo": ngo,
            "foodName": food,
            "unit": unit,
            "forecastWeek": None,
            "predictedDemand": None,
            "status": "Insufficient history: need at least 2 observed weeks"
        })
        continue

    latest_week = group["weekStart"].max()
    latest_demand = group.loc[
        group["weekStart"] == latest_week, "totalRequested"
    ].iloc[-1]

    forecasts.append({
        "ngo": ngo,
        "foodName": food,
        "unit": unit,
        "forecastWeek": (
            latest_week + pd.Timedelta(days=7)
        ).strftime("%Y-%m-%d"),
        "predictedDemand": float(latest_demand),
        "status": "Baseline estimate - not yet validated"
    })

result = pd.DataFrame(forecasts)
result.to_csv(output_file, index=False)

print("Baseline forecast file saved to:", output_file)
print(result.to_string(index=False))
print(
    "\nThis baseline repeats the latest observed weekly demand. "
    "It is not a trained AI model and is not yet validated."
)
