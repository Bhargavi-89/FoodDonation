import pandas as pd
import matplotlib.pyplot as plt

from sklearn.model_selection import train_test_split
from sklearn.tree import DecisionTreeClassifier
from sklearn.ensemble import RandomForestClassifier

from sklearn.metrics import (
    accuracy_score,
    precision_score,
    recall_score,
    f1_score,
    confusion_matrix,
    classification_report,
    ConfusionMatrixDisplay
)

# ---------------------------------
# NGO Recommendation Evaluation
# ---------------------------------

# Sample recommendation dataset
data = {
    "distance": [2, 5, 10, 3, 15, 8, 4, 12, 6, 18,
                 1, 9, 14, 7, 11, 16, 3, 13, 5, 20],
    "food_requirement": [80, 60, 40, 90, 30, 50, 85, 35, 70, 20,
                         95, 45, 25, 65, 55, 15, 88, 32, 75, 10],
    "urgency": [1, 1, 0, 1, 0, 1, 1, 0, 1, 0,
                1, 0, 0, 1, 1, 0, 1, 0, 1, 0],
    "recommended": [1, 1, 0, 1, 0, 1, 1, 0, 1, 0,
                    1, 0, 0, 1, 1, 0, 1, 0, 1, 0]
}

df = pd.DataFrame(data)

X = df[["distance", "food_requirement", "urgency"]]
y = df["recommended"]

# Split dataset into training and testing
X_train, X_test, y_train, y_test = train_test_split(
    X,
    y,
    test_size=0.30,
    random_state=42,
    stratify=y
)

# ---------------------------------
# Train Decision Tree
# ---------------------------------

decision_tree = DecisionTreeClassifier(
    max_depth=3,
    random_state=42
)

decision_tree.fit(X_train, y_train)

dt_predictions = decision_tree.predict(X_test)

# ---------------------------------
# Train Random Forest
# ---------------------------------

random_forest = RandomForestClassifier(
    n_estimators=100,
    max_depth=3,
    random_state=42
)

random_forest.fit(X_train, y_train)

rf_predictions = random_forest.predict(X_test)

# ---------------------------------
# Evaluation Function
# ---------------------------------

def evaluate_model(name, actual, predicted):

    accuracy = accuracy_score(actual, predicted)
    precision = precision_score(
        actual, predicted, zero_division=0
    )
    recall = recall_score(
        actual, predicted, zero_division=0
    )
    f1 = f1_score(
        actual, predicted, zero_division=0
    )

    print(f"\n{name} Evaluation")
    print("---------------------------")
    print(f"Accuracy:  {accuracy * 100:.2f}%")
    print(f"Precision: {precision * 100:.2f}%")
    print(f"Recall:    {recall * 100:.2f}%")
    print(f"F1-Score:  {f1 * 100:.2f}%")

    print("\nConfusion Matrix:")
    print(confusion_matrix(actual, predicted))

    return [
        accuracy * 100,
        precision * 100,
        recall * 100,
        f1 * 100
    ]


# Evaluate both models
dt_scores = evaluate_model(
    "Decision Tree", y_test, dt_predictions
)

rf_scores = evaluate_model(
    "Random Forest", y_test, rf_predictions
)

# ---------------------------------
# Comparison Table
# ---------------------------------

results = pd.DataFrame({
    "Metric": ["Accuracy", "Precision", "Recall", "F1-Score"],
    "Decision Tree": dt_scores,
    "Random Forest": rf_scores
})

print("\n===== MODEL PERFORMANCE COMPARISON =====")
print(results.to_string(index=False))

# ---------------------------------
# Comparison Graph
# ---------------------------------

metrics = ["Accuracy", "Precision", "Recall", "F1-Score"]

x = range(len(metrics))
width = 0.35

plt.figure(figsize=(10, 6))

plt.bar(
    [i - width/2 for i in x],
    dt_scores,
    width,
    label="Decision Tree"
)

plt.bar(
    [i + width/2 for i in x],
    rf_scores,
    width,
    label="Random Forest"
)

plt.xticks(list(x), metrics)
plt.ylabel("Performance (%)")
plt.xlabel("Evaluation Metrics")
plt.title("NGO Recommendation Model Performance Comparison")

plt.ylim(0, 110)
plt.legend()
plt.grid(axis="y", linestyle="--", alpha=0.5)

plt.tight_layout()
plt.savefig("ngo_recommendation_comparison.png", dpi=300)
plt.show()

# ---------------------------------
# Confusion Matrix Graphs
# ---------------------------------

fig, axes = plt.subplots(1, 2, figsize=(10, 4))

ConfusionMatrixDisplay.from_predictions(
    y_test,
    dt_predictions,
    ax=axes[0],
    cmap="Blues",
    colorbar=False
)

axes[0].set_title("Decision Tree")

ConfusionMatrixDisplay.from_predictions(
    y_test,
    rf_predictions,
    ax=axes[1],
    cmap="Greens",
    colorbar=False
)

axes[1].set_title("Random Forest")

plt.tight_layout()
plt.savefig("ngo_recommendation_confusion_matrices.png", dpi=300)
plt.show()

print("\nEvaluation completed successfully!")
print("Comparison graphs saved.")