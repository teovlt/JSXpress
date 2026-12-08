import mongoose from "mongoose";

export const connectDatabase = async (uri: string) => {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  console.log(`MongoDB connected (${mongoose.connection.name})`);
};

export const isDatabaseReady = () => mongoose.connection.readyState === mongoose.ConnectionStates.connected;
