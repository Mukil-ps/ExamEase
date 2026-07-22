"""
app.py -- the ML microservice.

This is a COMPLETELY SEPARATE server from the Node backend, running on
its own port (8000 by default). That's what "microservice" means here:
the Node backend has no idea HOW the prediction is made, it just calls
this service's HTTP endpoint and gets a number back, the same way it
would call any external API.

Run with: python app.py
"""
from flask import Flask, request, jsonify
import joblib
import pandas as pd

app = Flask(__name__)

# Load the trained model ONCE when the server starts, not on every request --
# loading a model file from disk is relatively slow, so we keep it in memory.
model = joblib.load("model.pkl")


@app.route("/predict-attendance", methods=["POST"])
def predict_attendance():
    data = request.get_json()
    registered_strength = data.get("registeredStrength")

    if registered_strength is None:
        return jsonify({"message": "registeredStrength is required"}), 400

    # The model expects the same shape of input it was trained on --
    # a table with one column, "registered_strength".
    input_df = pd.DataFrame({"registered_strength": [registered_strength]})
    prediction = model.predict(input_df)[0]

    return jsonify({"predictedAttendance": round(float(prediction))})


@app.route("/health", methods=["GET"])
def health():
    return jsonify({"status": "ok"})


if __name__ == "__main__":
    app.run(port=8000, debug=True)
