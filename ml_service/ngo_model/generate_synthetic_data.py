import pandas as pd
import numpy as np

from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

OUTPUT_FILE = BASE_DIR / "synthetic_ngo_demand.csv"


def main():

    np.random.seed(42)

    # Generate 150 consecutive weeks
    weeks = pd.date_range(
        start="2026-01-05",
        periods=150,
        freq="7D"
    )

    demand = []

    for i in range(150):

        # Seasonal variation
        seasonal = 28 * np.sin(2 * np.pi * i / 26)

        # Smaller demand fluctuations
        variation = 12 * np.sin(2 * np.pi * i / 9)

        # Gradual demand trend
        trend = 0.12 * i

        # Random variation
        noise = np.random.normal(0, 7)

        # Occasional additional demand
        event = np.random.choice([0, 0, 0, 10, 15])

        value = 75 + seasonal + variation + trend + noise + event

        # Keep demand within reasonable limits
        value = max(15, min(150, value))

        demand.append(round(value, 2))

    # Create dataframe
    df = pd.DataFrame({
        "weekStart": weeks.strftime("%Y-%m-%d"),
        "totalPeopleToFeed": demand
    })

    # Previous week demand
    df["previousWeekDemand"] = (
        df["totalPeopleToFeed"].shift(1)
    )

    # Previous two weeks demand
    df["previous2WeekDemand"] = (
        df["totalPeopleToFeed"].shift(2)
    )

    # Remove missing values
    df.dropna(inplace=True)

    # Save dataset
    df.to_csv(OUTPUT_FILE, index=False)

    print("Synthetic dataset generated successfully.")
    print("Total records:", len(df))

    print("\nDemand summary:")
    print(df["totalPeopleToFeed"].describe())

    print("\nDemand categories:")

    print("Low:", (df["totalPeopleToFeed"] <= 50).sum())

    print("Medium:", (
        (df["totalPeopleToFeed"] > 50) &
        (df["totalPeopleToFeed"] <= 100)
    ).sum())

    print("High:", (df["totalPeopleToFeed"] > 100).sum())

    print("\nSaved at:", OUTPUT_FILE)


if __name__ == "__main__":
    main()