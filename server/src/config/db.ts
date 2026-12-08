import mongoose from "mongoose";

/** Connects Mongoose and returns the native database handle, which Better Auth and the backups use directly. */
export const connectDatabase = async (uri: string) => {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  const { db } = mongoose.connection;
  if (!db) throw new Error("MongoDB connected without a database handle");
  console.log(`MongoDB connected (${db.databaseName})`);
  return db;
};

export const isDatabaseReady = () => mongoose.connection.readyState === mongoose.ConnectionStates.connected;
