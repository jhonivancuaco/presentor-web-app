import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

function readEnvFile() {
  const envPath = path.resolve(process.cwd(), '.env');
  if (!fs.existsSync(envPath)) {
    return {};
  }

  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  const env = {};

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    const separator = trimmed.indexOf('=');
    if (separator === -1) {
      continue;
    }

    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim();
    env[key] = value;
  }

  return env;
}

async function main() {
  const env = readEnvFile();
  const mongoUri = process.env.MONGODB_URI || env.MONGODB_URI || 'mongodb://127.0.0.1:27017/presentor';
  const dbName = 'presentor';
  const uploadsDir = path.resolve(process.cwd(), 'public/uploads');

  await mongoose.connect(mongoUri, { dbName });
  await mongoose.connection.db.dropDatabase();

  const password_hash = await bcrypt.hash('justinianthegreat!', 10);
  await mongoose.connection.db.collection('appusers').insertOne({
    _id: randomUUID(),
    username: 'eunika',
    email: 'info@eunika.agency',
    password_hash,
    name: 'Eunika Agency',
    role: 'developer',
    company_id: null,
    created_at: new Date(),
    updated_at: new Date(),
  });

  await mongoose.disconnect();

  fs.rmSync(uploadsDir, { recursive: true, force: true });

  console.log(`Cleared database "${dbName}", re-seeded the default developer, and removed uploaded files.`);
}

main().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
