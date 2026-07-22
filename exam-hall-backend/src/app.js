import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";

import authRoutes from "./routes/authRoutes.js";
import studentRoutes from "./routes/studentRoutes.js";
import repRoutes from "./routes/repRoutes.js";
import staffRoutes from "./routes/staffRoutes.js";
import hallRoutes from "./routes/hallRoutes.js";
import navigationRoutes from "./routes/navigationRoutes.js";
import contactRoutes from "./routes/contactRoutes.js"; // NEW -- powers the home page contact form
import notificationRoutes from "./routes/notificationRoutes.js"; // NEW -- in-app notification bell, any logged-in role
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();

app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json());
app.use(cookieParser());

app.use("/api/auth", authRoutes);
app.use("/api/student", studentRoutes);
app.use("/api/rep", repRoutes);
app.use("/api/staff", staffRoutes);
app.use("/api/halls", hallRoutes);
app.use("/api/navigation", navigationRoutes);
app.use("/api/contact", contactRoutes); // NEW -- this is the fix for correction 1
app.use("/api/notifications", notificationRoutes); // NEW -- notification bell, any logged-in role

app.get("/api/health", (req, res) => res.json({ status: "ok" }));

app.use(errorHandler);

export default app;
