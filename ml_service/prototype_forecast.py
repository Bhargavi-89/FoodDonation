
import pandas as pd
from pathlib import Path

folder = Path(__file__).resolve().parent
input_file = folder / "weekly_food_demand.csv"
output_file = folder / "prototype_forecasts.csv"

if not input_file.exists():
    print("weekly_food_demand.csv not found.")
    print("Run prepare_data.py first.")
    raise SystemExit(1)

df = pd.read_csv(input_file)

if df.empty:
    print("No weekly demand data available.")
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

group_cols = ["ngo", "foodName", "unit"]
results = []

for (ngo, food, unit), group in df.groupby(group_cols):
    group = group.sort_values("weekStart")
    latest = group.iloc[-1]

    if len(group) < 2:
        results.append({
            "ngo": ngo,
            "foodName": food,
            "unit": unit,
            "latestObservedDemand": latest["totalRequested"],
            "estimatedDemand": None,
            "status": "Insufficient history"
        })
        continue

    # Simple baseline: repeat the latest recorded weekly demand.
    estimate = float(latest["totalRequested"])

    results.append({
        "ngo": ngo,
        "foodName": food,
        "unit": unit,
        "latestObservedDemand": latest["totalRequested"],
        "estimatedDemand": estimate,
        "status": "Experimental baseline - not validated"
    })

result = pd.DataFrame(results)
result.to_csv(output_file, index=False)

print("\nPreliminary forecast results:")
print(result.to_string(index=False))

print("\nSaved to:", output_file)
print(
    "\nThis is a baseline prototype, not a trained AI model. "
    "Insufficient history is reported rather than inventing estimates."
)
