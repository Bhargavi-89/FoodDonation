
import pandas as pd
from pathlib import Path

# File paths
folder = Path(__file__).resolve().parent
input_file = folder / "real_food_requests.csv"
output_file = folder / "prepared_food_requests.csv"
weekly_file = folder / "weekly_food_demand.csv"


def main():
    if not input_file.exists():
        print("CSV file not found. Run export_requests.py first.")
        raise SystemExit(1)

    df = pd.read_csv(input_file)

    print("Total records:", len(df))

    # Ensure expected fields exist
    expected_columns = [
        "ngo",
        "foodName",
        "quantity",
        "unit",
        "requiredDate",
        "status",
        "createdAt",
        "updatedAt",
        "isTestData",
        "fulfilledQuantity",
        "fulfilledAt",
        "peopleToFeed",
    ]

    for column in expected_columns:
        if column not in df.columns:
            df[column] = pd.NA

    print("\nMissing values:")
    print(df.isnull().sum())

    # Standardize text fields
    for column in ["foodName", "unit", "status"]:
        df[column] = (
            df[column]
            .astype("string")
            .str.strip()
            .str.lower()
        )

    # Convert quantity fields to numeric
    df["quantity"] = pd.to_numeric(
        df["quantity"], errors="coerce"
    )

    df["fulfilledQuantity"] = pd.to_numeric(
        df["fulfilledQuantity"], errors="coerce"
    )

    df["peopleToFeed"] = pd.to_numeric(
        df["peopleToFeed"], errors="coerce"
    )

    # Parse dates consistently
    for column in [
        "requiredDate",
        "createdAt",
        "updatedAt",
        "fulfilledAt",
    ]:
        df[column] = pd.to_datetime(
            df[column], errors="coerce", utc=True
        )

    # Classify genuine, test and unknown records
    test_flag = (
        df["isTestData"]
        .astype("string")
        .str.strip()
        .str.lower()
    )

    df["dataType"] = "unknown"

    df.loc[
        test_flag.isin(["true", "1", "yes"]),
        "dataType"
    ] = "test"

    df.loc[
        test_flag.isin(["false", "0", "no"]),
        "dataType"
    ] = "genuine"

    # Validate request data
    invalid = (
        df["ngo"].isna()
        | df["foodName"].isna()
        | df["foodName"].eq("")
        | df["unit"].isna()
        | df["unit"].eq("")
        | df["quantity"].isna()
        | (df["quantity"] <= 0)
        | df["requiredDate"].isna()
    )

    df["needsReview"] = invalid

    # Missing creation dates also prevent weekly forecasting
    df["missingCreatedAt"] = df["createdAt"].isna()

    # Records suitable for further review
    df["eligibleForTrainingReview"] = (
        df["dataType"].eq("genuine")
        & ~df["needsReview"]
    )

    # Identify genuine fulfilled records with recorded outcomes
    df["hasFulfillmentOutcome"] = (
        df["dataType"].eq("genuine")
        & df["status"].eq("fulfilled")
        & df["fulfilledQuantity"].notna()
        & (df["fulfilledQuantity"] >= 0)
        & df["fulfilledAt"].notna()
    )

    # Report data quality
    print("\nData type counts:")
    print(df["dataType"].value_counts(dropna=False))

    print("\nRecords needing review:")
    print(int(df["needsReview"].sum()))

    print("\nRecords missing createdAt:")
    print(int(df["missingCreatedAt"].sum()))

    print("\nStatus counts:")
    print(df["status"].value_counts(dropna=False))

    print("\nRecords with genuine fulfillment outcomes:")
    print(int(df["hasFulfillmentOutcome"].sum()))

    training_df = df[df["hasFulfillmentOutcome"]].copy()

    print("\nRecords available for outcome-based training:")
    print(len(training_df))

    if training_df.empty:
        print(
            "Not enough genuine fulfillment outcomes "
            "for outcome-based training yet."
        )

    print("\nFood and unit combinations:")
    print(
        df.groupby(
            ["foodName", "unit"], dropna=False
        ).size()
    )

    print("\nValid genuine records for further review:")
    print(int(df["eligibleForTrainingReview"].sum()))

    # Save the prepared request dataset
    df.to_csv(output_file, index=False)

    print(f"\nPrepared dataset saved to: {output_file}")
    print("Data preparation completed; no model was trained.")
    print(
        "Requested quantity is not assumed to equal "
        "actual consumption."
    )

    # Prepare weekly demand using genuine valid requests only
        # Prepare weekly demand using genuine valid requests only
    forecast_df = df[
        (df["dataType"] == "genuine")
        & (~df["needsReview"])
        & (~df["missingCreatedAt"])
    ].copy()

    forecast_df["quantity"] = pd.to_numeric(
        forecast_df["quantity"], errors="coerce"
    )

    forecast_df["peopleToFeed"] = pd.to_numeric(
        forecast_df["peopleToFeed"], errors="coerce"
    )

    forecast_df["weekStart"] = (
        forecast_df["createdAt"].dt.normalize()
        - pd.to_timedelta(
            forecast_df["createdAt"].dt.dayofweek, unit="D"
        )
    )

    # 1. Weekly food quantity, grouped by food and unit
    quantity_df = forecast_df.dropna(
        subset=["ngo", "foodName", "unit", "weekStart", "quantity"]
    )

    weekly_food_demand = (
        quantity_df.groupby(
            ["ngo", "foodName", "unit", "weekStart"],
            as_index=False
        )["quantity"]
        .sum()
        .rename(columns={"quantity": "totalQuantity"})
        .sort_values(["ngo", "weekStart", "foodName"])
    )

    weekly_food_demand.to_csv(weekly_file, index=False)

    # 2. Weekly total people to feed, grouped by NGO
    people_df = forecast_df.dropna(
        subset=["ngo", "weekStart", "peopleToFeed"]
    )

    people_df = people_df[people_df["peopleToFeed"] > 0].copy()

    weekly_ngo_file = folder / "weekly_ngo_demand.csv"

    weekly_ngo_demand = (
        people_df.groupby(
            ["ngo", "weekStart"],
            as_index=False
        )["peopleToFeed"]
        .sum()
        .rename(columns={"peopleToFeed": "totalPeopleToFeed"})
        .sort_values(["ngo", "weekStart"])
    )

    weekly_ngo_demand.to_csv(weekly_ngo_file, index=False)

    print("\nWeekly food demand:")
    print(weekly_food_demand.to_string(index=False))

    print("\nWeekly NGO demand (people to feed):")
    print(weekly_ngo_demand.to_string(index=False))

    print("\nGenuine requests missing peopleToFeed:")
    print(int(forecast_df["peopleToFeed"].isna().sum()))

    print("\nSaved weekly food demand to:", weekly_file)
    print("Saved weekly NGO demand to:", weekly_ngo_file)
if __name__ == "__main__":
    main()

