
import os
import pandas as pd
from pymongo import MongoClient
from pathlib import Path
from dotenv import load_dotenv

# Load the existing project's MongoDB connection setting
project_root = Path(__file__).resolve().parent.parent
load_dotenv(project_root / ".env")

mongo_uri = os.getenv(
    "MONGO_URI",
    "mongodb://127.0.0.1:27017/majorProject"
)

output_path = Path(__file__).resolve().parent / "real_food_requests.csv"

def export_requests():
    client = MongoClient(mongo_uri, serverSelectionTimeoutMS=5000)

    try:
        # Verify the MongoDB connection
        client.admin.command("ping")
        db = client.get_default_database()

        if db is None:
           db = client["majorProject"]

        collection = db["foodrequests"]

        
        # Export only fields needed for demand-data analysis
        projection = {
    "_id": 0,
    "ngo": 1,
    "foodName": 1,
    "quantity": 1,
    "peopleToFeed": 1,
    "unit": 1,
    "requiredDate": 1,
    "status": 1,
    "fulfilledQuantity": 1,
    "fulfilledAt": 1,
    "createdAt": 1,
    "updatedAt": 1,
    "isTestData": 1
}

        records = list(collection.find({}, projection))

# Ensure fulfillment columns exist even for older records
        for record in records:
          record.setdefault("fulfilledQuantity", None)
          record.setdefault("fulfilledAt", None)

        if not records:
            print("No food requests found in MongoDB.")
            return

        df = pd.DataFrame(records)

        # Keep dates in a consistent readable format
        for column in [
    "requiredDate",
    "createdAt",
    "updatedAt",
    "fulfilledAt"
]:
            if column in df.columns:
                df[column] = pd.to_datetime(
                    df[column], errors="coerce", utc=True
                )

        df.to_csv(output_path, index=False)

        print("Food requests exported successfully.")
        print(f"Records exported: {len(df)}")
        print(f"CSV file: {output_path}")
        print("\nRequest status counts:")
        print(df["status"].value_counts(dropna=False))
        print("\nExported data preview:")
        print("\nExported CSV columns:")
        print(df.columns.tolist())

        print("\nFulfillment fields:")
        print(df[["foodName", "fulfilledQuantity", "fulfilledAt", "isTestData"]])

    except Exception as error:
        print("Export failed:", error)

    finally:
        client.close()


if __name__ == "__main__":
    export_requests()
