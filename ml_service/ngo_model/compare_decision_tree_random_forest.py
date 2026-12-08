import pandas as pd
import numpy as np
import matplotlib.pyplot as plt
import json

from pathlib import Path

from sklearn.tree import DecisionTreeRegressor
from sklearn.ensemble import RandomForestRegressor

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score
)

BASE_DIR = Path(__file__).resolve().parent

DATA_FILE = BASE_DIR / "synthetic_ngo_demand.csv"
GRAPH_FILE = BASE_DIR / "decision_tree_vs_random_forest.png"

FEATURES = [
    "previousWeekDemand",
    "previous2WeekDemand",
    "previous3WeekAverage",
    "weekNumber",
    "seasonSin",
    "seasonCos"
]


def classify_demand(values):

    return np.where(
        values <= 50, "Low",
        np.where(values <= 100, "Medium", "High")
    )


def prepare_features(df):

    df = df.copy()

    dates = pd.to_datetime(df["weekStart"])

    df["weekNumber"] = (
        dates.dt.isocalendar().week.astype(int)
    )

    df["seasonSin"] = np.sin(
        2 * np.pi * df["weekNumber"] / 52
    )

    df["seasonCos"] = np.cos(
        2 * np.pi * df["weekNumber"] / 52
    )

    df["previous3WeekAverage"] = (
        df["totalPeopleToFeed"]
        .shift(1)
        .rolling(3)
        .mean()
    )

    return df.dropna(
        subset=FEATURES + ["totalPeopleToFeed"]
    ).reset_index(drop=True)


def main():

    df = pd.read_csv(DATA_FILE)

    df = prepare_features(df)

    X = df[FEATURES]
    y = df["totalPeopleToFeed"]

    # Chronological 80:20 split
    test_size = int(np.ceil(len(df) * 0.20))

    X_train = X.iloc[:-test_size]
    X_test = X.iloc[-test_size:]

    y_train = y.iloc[:-test_size]
    y_test = y.iloc[-test_size:]

    models = {

        "Decision Tree": DecisionTreeRegressor(
            max_depth=5,
            min_samples_leaf=2,
            random_state=42
        ),

        "Random Forest": RandomForestRegressor(
            n_estimators=200,
            max_features=1.0,
            min_samples_leaf=2,
            random_state=42
        )
    }

    results = {}

    for name, model in models.items():

        model.fit(X_train, y_train)

        predictions = model.predict(X_test)

        actual = classify_demand(y_test)
        predicted = classify_demand(predictions)

        results[name] = {

            "Accuracy": accuracy_score(
                actual, predicted
            ) * 100,

            "Precision": precision_score(
                actual, predicted,
                average="weighted",
                zero_division=0
            ) * 100,

            "Recall": recall_score(
                actual, predicted,
                average="weighted",
                zero_division=0
            ) * 100,

            "F1-score": f1_score(
                actual, predicted,
                average="weighted",
                zero_division=0
            ) * 100
        }

    # Display results
    print("\nDECISION TREE VS RANDOM FOREST")
    print("--------------------------------")

    print(json.dumps(results, indent=4))

    metrics = [
        "Accuracy",
        "Precision",
        "Recall",
        "F1-score"
    ]

    x = np.arange(len(metrics))
    width = 0.35

    plt.figure(figsize=(10, 5.5))

    for i, (name, values) in enumerate(results.items()):

        scores = [
            values[metric] for metric in metrics
        ]

        bars = plt.bar(
            x + (i - 0.5) * width,
            scores,
            width,
            label=name
        )

        for bar, score in zip(bars, scores):

            plt.text(
                bar.get_x() + bar.get_width() / 2,
                bar.get_height() + 1,
                f"{score:.2f}%",
                ha="center",
                fontsize=9
            )

    plt.title(
        "Decision Tree vs Random Forest Performance"
    )

    plt.xlabel("Evaluation Metrics")
    plt.ylabel("Performance (%)")

    plt.xticks(x, metrics)
    plt.ylim(0, 105)

    plt.legend()
    plt.grid(axis="y", linestyle="--", alpha=0.4)

    plt.tight_layout()

    plt.savefig(
    GRAPH_FILE,
    dpi=300,
    bbox_inches="tight"
)

plt.close()

print("\nGraph saved successfully at:", GRAPH_FILE)


if __name__ == "__main__":
    main()