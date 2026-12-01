
import app from "./server.js";
import { settings } from "./config/env.js";
import { startBackgroundJobs } from "./services/reminders.js";

// Start background jobs during local development.
const stopJobs = startBackgroundJobs({
    reminders: settings.remindersEnabled
});

// Start the local Express server.
const server = app.listen(settings.port, () => {
    console.log(
        `Clinic API running at http://localhost:${settings.port}/api`
    );
});

// Gracefully stop the server and background jobs.
function shutdown() {
    stopJobs();

    server.close(() => {
        process.exit(0);
    });
}

process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
