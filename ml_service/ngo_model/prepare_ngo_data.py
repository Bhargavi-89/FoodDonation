import subprocess
import sys
from pathlib import Path

ML_SERVICE_DIR = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ML_SERVICE_DIR))

from export_requests import export_requests
import pandas as pd
from pathlib import Path

# Folder paths
BASE_DIR = Path(__file__).resolve().parent
ML_SERVICE_DIR = BASE_DIR.parent

INPUT_FILE = ML_SERVICE_DIR / "real_food_requests.csv"

OUTPUT_FILE = BASE_DIR / "ngo_weekly_demand.csv"


def main():

    export_requests()
    if not INPUT_FILE.exists():
        print("Food request data not found.")
        print("Run export_requests.py first.")
        return
    # Automatically build forecast features
    

    df = pd.read_csv(INPUT_FILE)

    print("Total records:", len(df))

    # Check required columns
    required_columns = [
        "ngo",
        "foodName",
        "quantity",
        "unit",
        "createdAt",
        "peopleToFeed",
        "isTestData"
    ]

    for column in required_columns:
        if column not in df.columns:
            print("Missing column:", column)
            return

    # Exclude test records
    test_flag = (
        df["isTestData"]
        .astype("string")
        .str.strip()
        .str.lower()
    )

    df = df[test_flag.isin(["false", "0", "no"])].copy()

    # Convert numeric columns
    df["peopleToFeed"] = pd.to_numeric(
        df["peopleToFeed"], errors="coerce"
    )

    df["quantity"] = pd.to_numeric(
        df["quantity"], errors="coerce"
    )

    # Convert dates
    df["createdAt"] = pd.to_datetime(
        df["createdAt"], errors="coerce", utc=True
    )

    # Remove records without essential information
    df = df.dropna(
        subset=["ngo", "foodName", "createdAt"]
    )

    # Create week starting Monday
    df["weekStart"] = (
        df["createdAt"].dt.normalize()
        - pd.to_timedelta(
            df["createdAt"].dt.dayofweek,
            unit="D"
        )
    )

    # Weekly people demand
    people_df = df.dropna(
        subset=["peopleToFeed"]
    ).copy()

    people_df = people_df[
        people_df["peopleToFeed"] > 0
    ]

    weekly_people = (
        people_df.groupby(
            ["ngo", "weekStart"],
            as_index=False
        )["peopleToFeed"]
        .sum()
        .rename(
            columns={
                "peopleToFeed": "totalPeopleToFeed"
            }
        )
    )

    # Weekly food quantity, keeping units separate
    food_df = df.dropna(
        subset=["foodName", "unit", "quantity"]
    ).copy()

    food_df = food_df[food_df["quantity"] > 0]

    weekly_food = (
        food_df.groupby(
            ["ngo", "foodName", "unit", "weekStart"],
            as_index=False
        )["quantity"]
        .sum()
        .rename(
            columns={
                "quantity": "totalQuantity"
            }
        )
    )

    # Save people-demand data
    weekly_people.to_csv(OUTPUT_FILE, index=False)

    subprocess.run(
        [
            sys.executable,
            str(BASE_DIR / "build_ngo_features.py")
        ],
        check=True
    )

    print("\nWeekly NGO demand:")
    print(weekly_people.to_string(index=False))

    print("\nWeekly food demand:")
    print(weekly_food.to_string(index=False))

    print("\nSaved file:", OUTPUT_FILE)


if __name__ == "__main__":
    main()
