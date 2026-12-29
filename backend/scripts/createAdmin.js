import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

/**
 * Manual admin bootstrap script.
 * Usage (from project root): npm --prefix backend run seed:admin
 * Reads ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD from backend/.env.
 * Never prints or hardcodes passwords.
 */
async function createAdmin() {
  const name = env.adminName;
  const email = env.adminEmail.toLowerCase();
  const password = env.adminPassword;

  if (!name || !email || !password) {
    console.error(
      '[ADMIN SEED] Missing required environment variables: ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD must be set in backend/.env.'
    );
    process.exit(1);
  }

  if (password.length < 8) {
    console.error(
      '[ADMIN SEED] ADMIN_PASSWORD must be at least 8 characters long.'
    );
    process.exit(1);
  }

  const dbResult = await connectDatabase();
  if (!dbResult.connected) {
    console.error('[ADMIN SEED] Cannot create admin because MongoDB is unavailable.');
    process.exit(1);
  }

  try {
    const existing = await User.findOne({ email });
    if (existing) {
      console.log(
        `[ADMIN SEED] An account for ${email} already exists (role: ${existing.role}). No changes made.`
      );
      return;
    }

    const admin = await User.create({
      name,
      email,
      password,
      role: 'admin',
      isActive: true,
    });

    console.log(
      `[ADMIN SEED] Admin account created successfully: ${admin.name} <${admin.email}> (role: ${admin.role}).`
    );
  } finally {
    await disconnectDatabase();
  }
}

createAdmin().catch((error) => {
  console.error(`[ADMIN SEED] Failed: ${error.message}`);
  process.exit(1);
});

