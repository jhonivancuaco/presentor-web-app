import bcrypt from 'bcryptjs';
import { AppUser } from './models';

const DEFAULT_DEVELOPER = {
  name: 'Eunika Agency',
  username: 'eunika',
  email: 'info@eunika.agency',
  password: 'justinianthegreat!',
};

let bootstrapPromise: Promise<void> | null = null;

export function ensureBootstrapData() {
  if (!bootstrapPromise) {
    bootstrapPromise = seedDefaultDeveloper().catch((error) => {
      bootstrapPromise = null;
      throw error;
    });
  }

  return bootstrapPromise;
}

async function seedDefaultDeveloper() {
  const existingDeveloper = await AppUser.findOne({ role: 'developer' });
  if (existingDeveloper) {
    return;
  }

  const password_hash = await bcrypt.hash(DEFAULT_DEVELOPER.password, 10);

  let account = await AppUser.findOne({
    $or: [
      { email: DEFAULT_DEVELOPER.email.toLowerCase() },
      { username: DEFAULT_DEVELOPER.username.toLowerCase() },
    ],
  });

  if (!account) {
    account = await AppUser.create({
      username: DEFAULT_DEVELOPER.username,
      email: DEFAULT_DEVELOPER.email,
      password_hash,
      name: DEFAULT_DEVELOPER.name,
      role: 'developer',
      company_id: null,
      updated_at: new Date(),
    });
  } else {
    account.username = DEFAULT_DEVELOPER.username;
    account.email = DEFAULT_DEVELOPER.email;
    account.password_hash = password_hash;
    account.name = DEFAULT_DEVELOPER.name;
    account.role = 'developer';
    account.company_id = null;
    account.updated_at = new Date();
    await account.save();
  }
}
