import mongoose from 'mongoose';
import { env } from './env.js';

const CONNECTION_STATES = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

let listenersRegistered = false;

/**
 * Removes potential MongoDB credentials from error messages before logging.
 */
function sanitizeErrorMessage(message = '') {
  return message.replace(/mongodb(\+srv)?:\/\/[^@\s]+@/gi, 'mongodb$1://<redacted>@');
}

/**
 * Returns the live Mongoose connection state as a readable string.
 */
export function getDatabaseStatus() {
  return CONNECTION_STATES[mongoose.connection.readyState] || 'disconnected';
}

function registerConnectionListeners() {
  if (listenersRegistered) {
    return;
  }

  mongoose.connection.on('connected', () => {
    console.log('[DB] MongoDB connected successfully.');
  });

  mongoose.connection.on('disconnected', () => {
    console.warn('[DB] MongoDB disconnected.');
  });

  mongoose.connection.on('error', (error) => {
    console.error(`[DB] MongoDB connection error: ${sanitizeErrorMessage(error.message)}`);
  });

  listenersRegistered = true;
}

/**
 * Connects to MongoDB Atlas using MONGO_URI from environment configuration.
 * Never logs credentials and reports real failure states instead of faking success.
 */
export async function connectDatabase() {
  registerConnectionListeners();

  if (!env.mongoUri || env.mongoUri === 'your_mongodb_connection_string') {
    const errorMessage =
      'Database connection skipped: MONGO_URI is not configured in backend/.env.';
    console.error(`[DB] ${errorMessage}`);
    return { connected: false, error: errorMessage };
  }

  try {
    await mongoose.connect(env.mongoUri, {
      serverSelectionTimeoutMS: 5000,
    });

    return { connected: true, error: null };
  } catch (error) {
    const safeMessage = sanitizeErrorMessage(error.message);
    console.error(`[DB] Failed to connect to MongoDB Atlas: ${safeMessage}`);
    return { connected: false, error: safeMessage };
  }
}

/**
 * Gracefully closes the Mongoose connection during server shutdown.
 */
export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.connection.close();
  }
}

