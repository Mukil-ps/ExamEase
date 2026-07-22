import dns from "dns";
dns.setServers(["8.8.8.8", "8.8.4.4"]); // force Node to use Google's DNS for this lookup specifically

import "dotenv/config"; // loads .env into process.env BEFORE anything else runs
import app from "./app.js";
import { connectDB } from "./config/db.js";

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
}

start();