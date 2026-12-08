import pandas as pd
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

INPUT_FILE = BASE_DIR / "ngo_weekly_demand.csv"
OUTPUT_FILE = BASE_DIR / "ngo_forecast_features.csv"


def main():

    if not INPUT_FILE.exists():
        print("Weekly demand file not found.")
        return

    df = pd.read_csv(INPUT_FILE)

    if df.empty:
        print("No demand records available.")
        return

    df["weekStart"] = pd.to_datetime(
        df["weekStart"], errors="coerce", utc=True
    )

    df["totalPeopleToFeed"] = pd.to_numeric(
        df["totalPeopleToFeed"], errors="coerce"
    )

    df = df.dropna(
        subset=["ngo", "weekStart", "totalPeopleToFeed"]
    )

    df = df.sort_values(["ngo", "weekStart"]).copy()

    # Previous week's demand
    df["previousWeekDemand"] = (
        df.groupby("ngo")["totalPeopleToFeed"].shift(1)
    )

    # Demand from two weeks earlier
    df["previous2WeekDemand"] = (
        df.groupby("ngo")["totalPeopleToFeed"].shift(2)
    )

    # Change from the previous week
    df["demandChange"] = (
        df["totalPeopleToFeed"] - df["previousWeekDemand"]
    )

    df.to_csv(OUTPUT_FILE, index=False)

    print("NGO forecast features created:")
    print(df.to_string(index=False))

    print("\nSaved file:", OUTPUT_FILE)


if __name__ == "__main__":
    main()