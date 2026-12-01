// import { settings } from "./config/env.js";
// import { connectDb, disconnectDb } from "./config/db.js";
// import { createApp } from "./app.js";
// import { startBackgroundJobs } from "./services/reminders.js";
// import { User } from "./models/index.js";

// await connectDb(settings.mongoUri);
// const app = createApp();
// const server = app.listen(settings.port, async () => {
//   console.log(
//     `Clinic API on http://localhost:${settings.port}/api  (MongoDB: ${settings.mongoUri.replace(/\/\/[^@]*@/, "//***@")})`,
//   );
//   if (!(await User.exists({ role: "admin" })))
//     console.log(
//       "No admin account yet — run:  npm run create-admin   (or npm run seed for sample setup data)",
//     );
//   const channels = [
//     settings.notify.whatsappToken && "WhatsApp",
//     settings.notify.smtpUrl && "email",
//   ].filter(Boolean);
//   console.log(
//     `External notifications: ${channels.length ? channels.join(" + ") : "off (in-app only; set WHATSAPP_* or SMTP_URL in .env)"}`,
//   );
// });
// const stopJobs = startBackgroundJobs({ reminders: settings.remindersEnabled });

// function shutdown() {
//   stopJobs();
//   server.close(() => disconnectDb().then(() => process.exit(0)));
//   setTimeout(() => process.exit(1), 8000).unref();
// }
// process.on("SIGINT", shutdown);
// process.on("SIGTERM", shutdown);


import dns from "node:dns";

import { settings } from "./config/env.js";
import { connectDb } from "./config/db.js";
import { createApp } from "./app.js";

// Use Google's public DNS servers for MongoDB SRV lookups.
dns.setServers(["8.8.8.8", "8.8.4.4"]);

// Connect to MongoDB Atlas.
await connectDb(settings.mongoUri);

// Create and export the Express application.
// const app = createApp();
const app = createApp({
  serveFrontend: settings.isProd
});

export default app;

