import mongoose from 'mongoose';

// Every request body and query string is parsed by a Zod schema into plain strings/numbers before it
// reaches a query, so user input can never smuggle in $-operators. strictQuery drops unknown filter keys.
mongoose.set('strictQuery', true);

export async function connectDb(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000, autoIndex: true });
  // Make sure unique indexes (slot locks, refs, emails) exist before the first request.
  await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  return mongoose.connection;
}

export const disconnectDb = () => mongoose.disconnect();
