from pathlib import Path
import pandas as pd

BASE_DIR = Path(__file__).resolve().parent
DATA_FILE = BASE_DIR / "shared_forecast_dataset.csv"

MIN_TRAIN_ROWS = 20
MIN_TEST_ROWS = 5


def main():
    if not DATA_FILE.exists():
        print("Dataset not found:", DATA_FILE)
        return

    df = pd.read_csv(DATA_FILE)

    required_columns = [
        "ngo",
        "weekStart",
        "totalPeopleToFeed"
    ]

    missing = [
        col for col in required_columns
        if col not in df.columns
    ]

    if missing:
        print("Missing required columns:", missing)
        return

    # Convert dates and demand values.
    df["weekStart"] = pd.to_datetime(
        df["weekStart"], errors="coerce", utc=True
    )

    df["totalPeopleToFeed"] = pd.to_numeric(
        df["totalPeopleToFeed"], errors="coerce"
    )

    df = df.dropna(subset=required_columns).copy()

    df = df[df["totalPeopleToFeed"] > 0].copy()

    df = df.sort_values(
        ["ngo", "weekStart"]
    ).reset_index(drop=True)

    print("Valid NGO-week records:", len(df))

    if df.empty:
        print("No valid weekly demand records available.")
        return

    # Keep the latest 20% of weeks for testing.
    unique_weeks = sorted(df["weekStart"].unique())

    if len(unique_weeks) < 2:
        print("INSUFFICIENT DATA: Need multiple distinct weeks.")
        print("No model was trained.")
        return

    split_index = max(1, int(len(unique_weeks) * 0.8))
    split_index = min(split_index, len(unique_weeks) - 1)

    cutoff_week = unique_weeks[split_index]

    train_data = df[df["weekStart"] < cutoff_week]
    test_data = df[df["weekStart"] >= cutoff_week]

    print("Training records:", len(train_data))
    print("Testing records:", len(test_data))

    # Check available historical data.
    if (
        len(train_data) < MIN_TRAIN_ROWS
        or len(test_data) < MIN_TEST_ROWS
    ):
        print("\nINSUFFICIENT DATA")
        print("No model was trained.")

        train_needed = max(
            0, MIN_TRAIN_ROWS - len(train_data)
        )

        test_needed = max(
            0, MIN_TEST_ROWS - len(test_data)
        )

        print("Minimum training rows required:", MIN_TRAIN_ROWS)
        print("Minimum testing rows required:", MIN_TEST_ROWS)
        print("Additional training rows needed:", train_needed)
        print("Additional testing rows needed:", test_needed)

        print(
            "\nCollect genuine historical NGO demand data. "
            "Do not create artificial records to meet these thresholds."
        )
        return

    # Check whether test NGOs also have training history.
    train_ngos = set(train_data["ngo"])
    test_ngos = set(test_data["ngo"])

    known_test_ngos = train_ngos.intersection(test_ngos)

    if not known_test_ngos:
        print("No test NGO has training history.")
        print("No model was trained.")
        return

    print("\nData checks passed.")
    print("Next step: implement model training and evaluation.")


if __name__ == "__main__":
    main()