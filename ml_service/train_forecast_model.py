
import pandas as pd
from pathlib import Path

folder = Path(__file__).resolve().parent
input_file = folder / "weekly_food_demand.csv"
report_file = folder / "forecast_training_readiness.csv"

if not input_file.exists():
    print("Weekly demand data not found.")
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
    observed_weeks = group["weekStart"].nunique()

    results.append({
        "ngo": ngo,
        "foodName": food,
        "unit": unit,
        "observedWeeks": observed_weeks,
        "trainingReady": observed_weeks >= 8,
        "status": (
            "Ready for model experiments"
            if observed_weeks >= 8
            else "Collect more genuine weekly data"
        )
    })

report = pd.DataFrame(results)
report.to_csv(report_file, index=False)

print("\nTraining readiness report:")
print(report.to_string(index=False))
print("\nReport saved to:", report_file)

if report.empty or not report["trainingReady"].any():
    print(
        "\nNo food group has enough observed weeks yet. "
        "No model was trained."
    )
else:
    print(
        "\nAt least one group meets the initial threshold. "
        "Further data validation and chronological testing "
        "are required before training."
    )
