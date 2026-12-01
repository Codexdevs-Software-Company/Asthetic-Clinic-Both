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

import { settings } from "./config/env.js";
import { connectDb } from "./config/db.js";
import { createApp } from "./app.js";

// Connect to MongoDB before accepting requests.
// The connection is established when the Vercel instance initializes.
await connectDb(settings.mongoUri);

// Create the Express application using your existing configuration.
const app = createApp();

// Export Express app for Vercel.
export default app;
