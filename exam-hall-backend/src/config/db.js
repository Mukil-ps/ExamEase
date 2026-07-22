import mongoose from "mongoose";

/**
 * One function, called once from server.js. Mongoose manages a connection
 * pool internally, so every model in the app (User, Hall, Booking...)
 * shares this single connection rather than opening a new one per request.
 */
export async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGO_URI);
    console.log("MongoDB connected");
  } catch (err) {
    console.error("MongoDB connection failed:", err.message);
    process.exit(1); // no point running the server without a database
  }
}
