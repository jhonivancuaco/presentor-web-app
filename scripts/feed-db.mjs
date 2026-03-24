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

    env[trimmed.slice(0, separator).trim()] = trimmed.slice(separator + 1).trim();
  }

  return env;
}

function slugify(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function generateSecretPassword(length = 14) {
  const pool = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%^&*';
  let result = '';
  for (let index = 0; index < length; index += 1) {
    result += pool[Math.floor(Math.random() * pool.length)];
  }
  return result;
}

function makeDateOffset(daysAgo, hourOffset = 0) {
  const date = new Date();
  date.setDate(date.getDate() - daysAgo);
  date.setHours(9 + hourOffset, (daysAgo * 11) % 60, 0, 0);
  return date;
}

function getDummyProductImages() {
  const productsDir = path.resolve(process.cwd(), 'public', 'uploads', 'products');
  if (!fs.existsSync(productsDir)) {
    return [];
  }

  return fs
    .readdirSync(productsDir)
    .filter((file) => /\.(png|jpe?g|webp|gif)$/i.test(file))
    .map((file) => `/uploads/products/${file}`);
}

async function main() {
  const env = readEnvFile();
  const mongoUri = process.env.MONGODB_URI || env.MONGODB_URI || 'mongodb://127.0.0.1:27017/presentor';

  await mongoose.connect(mongoUri, { dbName: 'presentor' });

  const db = mongoose.connection.db;
  const companies = await db.collection('companies').find({}).toArray();
  const usersCollection = db.collection('appusers');
  const productsCollection = db.collection('products');
  const sessionsCollection = db.collection('loginsessions');
  const dummyProductImages = getDummyProductImages();

  let createdUsers = 0;
  let createdProducts = 0;
  let createdSessions = 0;

  for (const company of companies) {
    const companyId = String(company._id);
    const companySlug = slugify(company.name) || companyId;
    const adminUser = await usersCollection.findOne({ company_id: companyId, role: { $ne: 'developer' } });
    if (!adminUser) {
      continue;
    }

    await usersCollection.deleteMany({
      company_id: companyId,
      email: { $regex: `@${companySlug}\\.feed\\.presentor\\.local$`, $options: 'i' },
    });

    await productsCollection.deleteMany({
      company_id: companyId,
      description: { $regex: '^Feed seed:', $options: 'i' },
    });

    await sessionsCollection.deleteMany({
      company_id: companyId,
      source: 'feed',
    });

    const dummyUsers = [
      { name: 'Mara Sales', username: `${companySlug}-sales`, role: 'representative', oppi: 'OPPI-101', team: 'Field Team' },
      { name: 'Noel Support', username: `${companySlug}-support`, role: 'representative', oppi: 'OPPI-102', team: 'Support Team' },
    ];

    const createdCompanyUsers = [];
    for (const [index, dummyUser] of dummyUsers.entries()) {
      const email = `${dummyUser.username}@${companySlug}.feed.presentor.local`;
      const passwordHash = await bcrypt.hash('feedpassword123', 10);
      const secretPassword = generateSecretPassword();
      const secretPasswordHash = await bcrypt.hash(secretPassword, 10);
      const createdAt = makeDateOffset(8 - index, index);
      const userId = randomUUID();

      await usersCollection.insertOne({
        _id: userId,
        username: dummyUser.username,
        email,
        password_hash: passwordHash,
        secret_password_hash: secretPasswordHash,
        secret_password: secretPassword,
        name: dummyUser.name,
        oppi: dummyUser.oppi,
        team: dummyUser.team,
        role: dummyUser.role,
        company_id: companyId,
        created_at: createdAt,
        updated_at: createdAt,
      });

      createdCompanyUsers.push({
        _id: userId,
        name: dummyUser.name,
        email,
        username: dummyUser.username,
        role: dummyUser.role,
      });
      createdUsers += 1;
    }

    const dummyProducts = [
      {
        name: 'Starter Catalog Deck',
        brand: 'Brand North',
        category: 'Sales Enablement',
        description: 'Feed seed: starter deck for the company catalog.',
      },
      {
        name: 'Representative FAQ Kit',
        brand: 'Brand North',
        category: 'Support',
        description: 'Feed seed: quick support references for the team.',
      },
      {
        name: 'Launch Visual Aid',
        brand: 'Brand Prime',
        category: 'Marketing',
        description: 'Feed seed: launch-focused visual aid and attachment bundle.',
      },
    ];

    for (const [index, product] of dummyProducts.entries()) {
      const createdAt = makeDateOffset(6 - index, index + 1);
      await productsCollection.insertOne({
        _id: randomUUID(),
        ...product,
        image_url: dummyProductImages[index % dummyProductImages.length] || null,
        attachments: [
          {
            name: `${slugify(product.name)}.pdf`,
            url: '/sample-feed.pdf',
          },
        ],
        company_id: companyId,
        created_at: createdAt,
        updated_at: createdAt,
      });
      createdProducts += 1;
    }

    const sessionActors = [
      {
        user_id: String(adminUser._id),
        user_name: adminUser.name,
        user_email: adminUser.email,
        username: adminUser.username || null,
        role: adminUser.role,
        method: 'password',
      },
      ...createdCompanyUsers.map((user) => ({
        user_id: user._id,
        user_name: user.name,
        user_email: user.email,
        username: user.username,
        role: user.role,
        method: 'password',
      })),
    ];

    for (const [index, actor] of sessionActors.entries()) {
      for (let repeat = 0; repeat < 3; repeat += 1) {
        const createdAt = makeDateOffset(index + repeat, repeat);
        await sessionsCollection.insertOne({
          _id: randomUUID(),
          session_id: randomUUID(),
          company_id: companyId,
          company_name: company.name,
          user_id: actor.user_id,
          user_name: actor.user_name,
          user_email: actor.user_email,
          username: actor.username,
          role: actor.role,
          method: actor.method,
          source: 'feed',
          created_at: createdAt,
        });
        createdSessions += 1;
      }
    }
  }

  await mongoose.disconnect();
  console.log(`Feed complete: users=${createdUsers}, products=${createdProducts}, sessions=${createdSessions}`);
}

main().catch(async (error) => {
  console.error(error);
  try {
    await mongoose.disconnect();
  } catch {}
  process.exit(1);
});
