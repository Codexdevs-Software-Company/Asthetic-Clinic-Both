
import dns from "node:dns";

import { settings } from "./config/env.js";
import { connectDb } from "./config/db.js";
import { createApp } from "./app.js";
import { startBackgroundJobs } from "./services/reminders.js";

// Configure DNS for MongoDB Atlas SRV lookups.
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Create the Express application.
// In production, Express also serves the React frontend.
const app = createApp({
  serveFrontend: settings.isProd
});

// Connect to MongoDB without top-level await.
// This is important for Hostinger's Passenger startup loader.
connectDb(settings.mongoUri)
  .then(() => {
    console.log("MongoDB connected successfully.");

    // Start scheduled reminder jobs.
    startBackgroundJobs({
      reminders: settings.remindersEnabled
    });

    // Use the port provided by Hostinger.
    const port = Number(process.env.PORT || settings.port || 4000);

    // Start Express. Passenger manages the application process.
    app.listen(port, "0.0.0.0", () => {
      console.log(`Clinic application listening on port ${port}`);
    });
  })
  .catch((error) => {
    console.error("Application startup failed:", error);
    process.exit(1);
  });
