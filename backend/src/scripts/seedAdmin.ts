import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from '../config/db.js';
import { env } from '../config/env.js';
import { User } from '../models/User.js';

async function seedAdmin(): Promise<void> {
  const email = (process.env.ADMIN_SEED_EMAIL || 'admin@nexcart.demo').trim().toLowerCase();
  const password = process.env.ADMIN_SEED_PASSWORD;
  const name = (process.env.ADMIN_SEED_NAME || 'NexCart Moderator').trim();

  if (!password || password.length < 8) {
    throw new Error('ADMIN_SEED_PASSWORD env var (min 8 chars) is required');
  }

  await connectDatabase(env.MONGODB_URI);

  const passwordHash = await bcrypt.hash(password, 10);
  await User.updateOne(
    { email },
    {
      $set: {
        name,
        email,
        passwordHash,
        role: 'admin',
        isActive: true,
      },
    },
    { upsert: true }
  );

  console.log(`[NexCart Admin Seed] Upserted admin account (${email})`);
  await disconnectDatabase();
}

seedAdmin().catch((err) => {
  console.error(
    '[NexCart Admin Seed] Failed:',
    err instanceof Error ? err.message : 'Unknown error'
  );
  process.exit(1);
});
