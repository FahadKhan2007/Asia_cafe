const mongoose = require('mongoose');

let listenersAttached = false;
let reconnectTimer = null;

const getMongoUri = () => process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/asia_cafe';

const scheduleReconnect = () => {
  if (reconnectTimer || mongoose.connection.readyState === 1 || process.env.NODE_ENV === 'test') {
    return;
  }
  reconnectTimer = setTimeout(async () => {
    reconnectTimer = null;
    try {
      await mongoose.connect(getMongoUri(), {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 20,
        retryWrites: true
      });
    } catch (err) {
      console.error(`MongoDB reconnect attempt failed: ${err.message}`);
      scheduleReconnect();
    }
  }, 5000);
};

const connectDB = async () => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB disconnected. Scheduling reconnect...');
      scheduleReconnect();
    });
    mongoose.connection.on('error', (err) => {
      console.error(`MongoDB connection error: ${err.message}`);
    });
    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB connection restored.');
    });
  }

  const maxAttempts = process.env.NODE_ENV === 'test' ? 1 : 4;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const conn = await mongoose.connect(getMongoUri(), {
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 20,
        retryWrites: true
      });
      console.log(`MongoDB Connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      console.error(`Error connecting to MongoDB (attempt ${attempt}/${maxAttempts}): ${error.message}`);
      if (attempt < maxAttempts) {
        await new Promise((r) => setTimeout(r, attempt * 2000));
      } else if (process.env.NODE_ENV === 'test') {
        process.exit(1);
      } else {
        scheduleReconnect();
      }
    }
  }
  return null;
};

module.exports = connectDB;
