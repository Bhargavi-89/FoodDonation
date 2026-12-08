import pandas as pd
from pathlib import Path

# File paths
folder = Path(__file__).resolve().parent

people_file = folder / "weekly_ngo_demand.csv"
food_file = folder / "weekly_food_demand.csv"

output_file = folder / "shared_forecast_dataset.csv"
report_file = folder / "shared_forecast_readiness.csv"

# Preliminary threshold, not a guarantee of model accuracy.
MIN_OBSERVED_WEEKS = 8


def main():

    # Check whether weekly NGO demand exists.
    if not people_file.exists():
        print("weekly_ngo_demand.csv not found.")
        print("Run prepare_data.py first.")
        raise SystemExit(1)

    df = pd.read_csv(people_file)

    required = [
        "ngo",
        "weekStart",
        "totalPeopleToFeed",
    ]

    if df.empty or any(column not in df.columns for column in required):
        print("Weekly NGO dataset is empty or missing required columns.")
        raise SystemExit(1)

    # Convert dates and demand values.
    df["weekStart"] = pd.to_datetime(
        df["weekStart"], errors="coerce", utc=True
    )

    df["totalPeopleToFeed"] = pd.to_numeric(
        df["totalPeopleToFeed"], errors="coerce"
    )

    df = df.dropna(subset=required).copy()
    df = df[df["totalPeopleToFeed"] > 0].copy()

    if df.empty:
        print("No valid weekly NGO demand records found.")
        raise SystemExit(1)

    # Standardize NGO identifiers.
    df["ngo"] = df["ngo"].astype("string").str.strip()

    df = df[df["ngo"].notna() & df["ngo"].ne("")].copy()

    # One row per NGO per week.
    df = (
        df.groupby(["ngo", "weekStart"], as_index=False)
        ["totalPeopleToFeed"]
        .sum()
        .sort_values(["ngo", "weekStart"])
        .reset_index(drop=True)
    )

    # Create previous-week demand features.
    feature_groups = []

    for _, group in df.groupby("ngo", sort=False):

        group = group.sort_values("weekStart").copy()

        demand_by_week = group.set_index(
            "weekStart"
        )["totalPeopleToFeed"]

        previous_week = group["weekStart"] - pd.Timedelta(days=7)
        previous_two_weeks = group["weekStart"] - pd.Timedelta(days=14)

        group["previousWeekDemand"] = previous_week.map(
            demand_by_week
        )

        group["previous2WeekDemand"] = previous_two_weeks.map(
            demand_by_week
        )

        group["weekOfYear"] = (
            group["weekStart"].dt.isocalendar().week.astype(int)
        )

        group["month"] = group["weekStart"].dt.month

        feature_groups.append(group)

    df = pd.concat(feature_groups, ignore_index=True)

    # Save forecasting dataset.
    df.to_csv(output_file, index=False)

    # Create NGO-level readiness report.
    readiness_rows = []

    for ngo, group in df.groupby("ngo", sort=False):

        weeks = (
            group["weekStart"]
            .dt.normalize()
            .drop_duplicates()
            .sort_values()
            .reset_index(drop=True)
        )

        observed_weeks = len(weeks)

        expected_weeks = pd.date_range(
            start=weeks.iloc[0],
            end=weeks.iloc[-1],
            freq="7D",
        )

        missing_week_count = len(expected_weeks) - observed_weeks

        first_week = weeks.iloc[0].strftime("%Y-%m-%d")
        latest_week = weeks.iloc[-1].strftime("%Y-%m-%d")

        if observed_weeks < MIN_OBSERVED_WEEKS:
            status = "Collect more history"
        elif missing_week_count > 0:
            status = "Review missing weeks"
        else:
            status = "Eligible for further evaluation"

        readiness_rows.append({
            "ngo": ngo,
            "observedWeeks": observed_weeks,
            "firstWeek": first_week,
            "latestWeek": latest_week,
            "missingWeekCount": missing_week_count,
            "status": status,
        })

    readiness = pd.DataFrame(readiness_rows)

    readiness.to_csv(report_file, index=False)

    print("Shared dataset saved to:", output_file)
    print("Readiness report saved to:", report_file)

    print("\nNGO weekly forecasting dataset:")
    print(df.to_string(index=False))

    print("\nNGO readiness report:")
    print(readiness.to_string(index=False))

    # Food-wise quantities are retained separately.
    if food_file.exists():
        food_df = pd.read_csv(food_file)

        print("\nFood-wise weekly demand:")
        print(food_df.to_string(index=False))
    else:
        print("\nFood-wise weekly demand file not found.")

    print(
        "\nDataset preparation completed. "
        "No model was trained, and missing demand was not invented."
    )


if __name__ == "__main__":
    main()