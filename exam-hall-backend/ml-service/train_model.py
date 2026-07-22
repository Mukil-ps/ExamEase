"""
train_model.py
---------------------------------------------------------------
Run this once with: python train_model.py
It creates model.pkl, which app.py loads to answer predictions.

STEP 1: Get training data.
In a real college, you'd export past exam records (registered strength vs
actual attendance) into a CSV. Since we don't have that history yet, we
generate REALISTIC SYNTHETIC data instead -- attendance is usually 70-95%
of registered strength, with some random variation, just like real life.
This is a completely normal thing to do for a student project when real
historical data doesn't exist yet.
"""
import numpy as np
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.ensemble import RandomForestRegressor
from sklearn.metrics import mean_absolute_error
import joblib

np.random.seed(42)  # makes the "random" data reproducible every time you run this

# Generate 500 fake past exams
n_samples = 500
registered_strength = np.random.randint(20, 150, n_samples)  # random class sizes between 20 and 150

# STEP 2: Decide the relationship we want the model to LEARN.
# Real attendance is typically 70-95% of registered strength, with some
# natural randomness. The model isn't told this formula -- it has to
# discover it from the examples alone.
attendance_rate = np.random.uniform(0.70, 0.95, n_samples)
actual_attendance = (registered_strength * attendance_rate).round()

data = pd.DataFrame({
    "registered_strength": registered_strength,
    "actual_attendance": actual_attendance,
})

# STEP 3: Split into FEATURES (what we know beforehand) and LABEL (what
# we're trying to predict). Here it's simple -- one feature, one label.
X = data[["registered_strength"]]   # features (input)
y = data["actual_attendance"]        # label (the answer we want to predict)

# STEP 4: Train/test split. We hide 20% of the examples from the model
# during training, so we can test afterwards on data it has NEVER seen --
# this is how we check the model actually learned a general pattern,
# rather than just memorizing the training examples.
X_train, X_test, y_train, y_test = train_test_split(X, y, test_size=0.2, random_state=42)

# STEP 5: Train the model. RandomForestRegressor builds many small decision
# trees and averages their predictions -- a solid, easy-to-explain default
# choice for beginners (no complex tuning needed to get reasonable results).
model = RandomForestRegressor(n_estimators=100, random_state=42)
model.fit(X_train, y_train)  # this is the actual "learning" step

# STEP 6: Evaluate. Mean Absolute Error = on average, how far off (in
# number of students) our predictions are from the real answer on data
# the model never saw during training.
predictions = model.predict(X_test)
mae = mean_absolute_error(y_test, predictions)
print(f"Trained. Mean Absolute Error on unseen test data: {mae:.2f} students")

# STEP 7: Save the trained model to a file so app.py can load it instantly
# at request time, instead of retraining from scratch on every prediction.
joblib.dump(model, "model.pkl")
print("Saved model.pkl")
