import mongoose from 'mongoose';
import { randomUUID } from 'node:crypto';
import { normalizeUploadUrl } from './uploads';

const stringId = {
  type: String,
  default: () => randomUUID(),
};

const companySchema = new mongoose.Schema(
  {
    _id: stringId,
    name: { type: String, required: true, trim: true },
    logo_url: { type: String, default: null },
    theme_color: { type: String, default: '#007bff' },
    created_at: { type: Date, default: () => new Date() },
    updated_at: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

const userSchema = new mongoose.Schema(
  {
    _id: stringId,
    username: { type: String, unique: true, sparse: true, trim: true, lowercase: true, default: null },
    email: { type: String, required: true, unique: true, trim: true, lowercase: true },
    password_hash: { type: String, required: true },
    secret_password_hash: { type: String, default: null },
    secret_password: { type: String, default: null },
    name: { type: String, required: true, trim: true },
    oppi: { type: String, default: null, trim: true },
    team: { type: String, default: null, trim: true },
    role: { type: String, enum: ['admin', 'developer', 'representative', 'owner', 'staff'], required: true },
    company_id: { type: String, default: null },
    created_at: { type: Date, default: () => new Date() },
    updated_at: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

const productSchema = new mongoose.Schema(
  {
    _id: stringId,
    name: { type: String, required: true, trim: true },
    brand: { type: String, default: null, trim: true },
    category: { type: String, default: null, trim: true },
    description: { type: String, default: null },
    image_url: { type: String, default: null },
    attachments: {
      type: [
        new mongoose.Schema(
          {
            name: { type: String, required: true, trim: true },
            url: { type: String, required: true, trim: true },
          },
          { _id: false, versionKey: false }
        ),
      ],
      default: [],
    },
    company_id: { type: String, required: true },
    created_at: { type: Date, default: () => new Date() },
    updated_at: { type: Date, default: () => new Date() },
  },
  { versionKey: false }
);

const loginSessionSchema = new mongoose.Schema(
  {
    _id: stringId,
    session_id: { type: String, required: true, trim: true, index: true },
    company_id: { type: String, required: true, index: true },
    company_name: { type: String, required: true, trim: true },
    user_id: { type: String, required: true, index: true },
    user_name: { type: String, required: true, trim: true },
    user_email: { type: String, required: true, trim: true, lowercase: true },
    username: { type: String, default: null, trim: true, lowercase: true },
    role: { type: String, required: true, trim: true },
    method: { type: String, default: 'password', trim: true },
    source: { type: String, default: 'dashboard', trim: true },
    created_at: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);

if (process.env.NODE_ENV !== 'production') {
  delete mongoose.models.Company;
  delete mongoose.models.AppUser;
  delete mongoose.models.Product;
  delete mongoose.models.LoginSession;
}

export const Company = mongoose.model('Company', companySchema);
export const AppUser = mongoose.model('AppUser', userSchema);
export const UserProfile = AppUser;
export const Product = mongoose.model('Product', productSchema);
export const LoginSession = mongoose.model('LoginSession', loginSessionSchema);

export function toEntity<T extends { _id: string; toObject: () => Record<string, unknown> }>(doc: T) {
  const item = doc.toObject();
  const { _id, ...rest } = item;
  const entity = { id: _id, ...rest } as Record<string, unknown>;

  if ('logo_url' in entity) {
    entity.logo_url = normalizeUploadUrl(entity.logo_url as string | null | undefined);
  }

  if ('image_url' in entity) {
    entity.image_url = normalizeUploadUrl(entity.image_url as string | null | undefined);
  }

  if (Array.isArray(entity.attachments)) {
    entity.attachments = entity.attachments.map((attachment) => {
      if (!attachment || typeof attachment !== 'object') {
        return attachment;
      }

      const candidate = attachment as Record<string, unknown>;
      return {
        ...candidate,
        url: normalizeUploadUrl(candidate.url as string | null | undefined),
      };
    });
  }

  return entity;
}

export function toPublicUser(doc: { _id: string; toObject: () => Record<string, unknown> }) {
  const item = toEntity(doc);
  const { password_hash, secret_password_hash, secret_password, ...rest } = item as Record<string, unknown>;
  return rest;
}
