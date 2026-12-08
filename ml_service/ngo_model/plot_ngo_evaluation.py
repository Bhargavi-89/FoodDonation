
import json
import matplotlib.pyplot as plt
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent

METRICS_FILE = BASE_DIR / "synthetic_ngo_metrics.json"
OUTPUT_FILE = BASE_DIR / "synthetic_ngo_evaluation.png"

with open(METRICS_FILE, "r") as file:
    metrics = json.load(file)

names = [
    "Accuracy",
    "Precision",
    "Recall",
    "F1-score"
]

values = [
    metrics["Accuracy"],
    metrics["Precision"],
    metrics["Recall"],
    metrics["F1_Score"]
]

plt.figure(figsize=(9, 5))

bars = plt.bar(names, values)

plt.title("NGO Demand Prediction - Evaluation Metrics")
plt.xlabel("Evaluation Metrics")
plt.ylabel("Score (%)")

plt.ylim(0, 100)
plt.grid(axis="y", linestyle="--", alpha=0.4)

for bar, value in zip(bars, values):
    plt.text(
        bar.get_x() + bar.get_width() / 2,
        bar.get_height() + 1,
        f"{value:.2f}%",
        ha="center"
    )

plt.tight_layout()

plt.savefig(OUTPUT_FILE, dpi=300)

plt.show()

print("Graph saved at:", OUTPUT_FILE)
