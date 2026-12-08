
import pandas as pd
from pathlib import Path

folder = Path(__file__).resolve().parent
input_file = folder / "weekly_food_demand.csv"
output_file = folder / "forecast_features.csv"
report_file = folder / "forecast_readiness.csv"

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

df = df.sort_values(
    ["ngo", "foodName", "unit", "weekStart"]
).copy()

group_cols = ["ngo", "foodName", "unit"]

df["weekOfYear"] = (
    df["weekStart"].dt.isocalendar().week.astype(int)
)
df["month"] = df["weekStart"].dt.month

df["previousWeekDemand"] = (
    df.groupby(group_cols)["totalRequested"].shift(1)
)

df["previous2WeekDemand"] = (
    df.groupby(group_cols)["totalRequested"].shift(2)
)

df["previous3WeekDemand"] = (
    df.groupby(group_cols)["totalRequested"].shift(3)
)

df.to_csv(output_file, index=False)

readiness = (
    df.groupby(group_cols)
    .agg(
        observedWeeks=("weekStart", "nunique"),
        firstWeek=("weekStart", "min"),
        latestWeek=("weekStart", "max"),
        totalRecordedDemand=("totalRequested", "sum")
    )
    .reset_index()
)

readiness["forecastReady"] = (
    readiness["observedWeeks"] >= 8
)

readiness["status"] = readiness["observedWeeks"].apply(
    lambda count:
        "Collect more genuine weekly data"
        if count < 8
        else "Ready for forecasting experiments"
)

readiness["firstWeek"] = (
    readiness["firstWeek"].dt.strftime("%Y-%m-%d")
)
readiness["latestWeek"] = (
    readiness["latestWeek"].dt.strftime("%Y-%m-%d")
)

readiness.to_csv(report_file, index=False)

print("\nForecast features saved to:", output_file)
print("Readiness report saved to:", report_file)

print("\nForecast readiness:")
print(readiness.to_string(index=False))

print("\nRows with previous-week history:",
      int(df["previousWeekDemand"].notna().sum()))

print(
    "\nNote: Eight observed weeks is an initial development threshold, "
    "not proof that a model will be accurate. "
    "The model is not trained or validated yet."
)
