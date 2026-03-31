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
    product_grid_columns: { type: Number, default: 3 },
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
            group_id: { type: String, default: null, trim: true },
            source_name: { type: String, default: null, trim: true },
            thumbnail_url: { type: String, default: null, trim: true },
            type: { type: String, default: null, trim: true },
            title: { type: String, default: null, trim: true },
            size: { type: Number, default: null },
            status: { type: String, default: null, trim: true },
            uploaded_at: { type: Date, default: null },
            converted_at: { type: Date, default: null },
            page_number: { type: Number, default: null },
            hotspots: {
              type: [
                new mongoose.Schema(
                  {
                    id: { type: String, required: true, trim: true },
                    label: { type: String, default: 'Hotspot', trim: true },
                    x: { type: Number, required: true },
                    y: { type: Number, required: true },
                    width: { type: Number, required: true },
                    height: { type: Number, required: true },
                    shape: { type: String, default: 'rectangle', trim: true },
                    target_page_id: { type: String, default: null, trim: true },
                    target_url: { type: String, default: null, trim: true },
                  },
                  { _id: false, versionKey: false }
                ),
              ],
              default: [],
            },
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

const activityLogSchema = new mongoose.Schema(
  {
    _id: stringId,
    company_id: { type: String, required: true, index: true },
    user_id: { type: String, required: true, index: true },
    user_name: { type: String, required: true, trim: true },
    user_email: { type: String, required: true, trim: true, lowercase: true },
    username: { type: String, default: null, trim: true, lowercase: true },
    session_id: { type: String, default: null, trim: true, index: true },
    action: { type: String, required: true, trim: true, index: true },
    resource_type: { type: String, default: 'system', trim: true },
    resource_id: { type: String, default: null, trim: true },
    description: { type: String, required: true, trim: true },
    metadata: { type: mongoose.Schema.Types.Mixed, default: null },
    created_at: { type: Date, default: () => new Date(), index: true },
  },
  { versionKey: false }
);

if (process.env.NODE_ENV !== 'production') {
  delete mongoose.models.Company;
  delete mongoose.models.AppUser;
  delete mongoose.models.Product;
  delete mongoose.models.LoginSession;
  delete mongoose.models.ActivityLog;
}

export const Company = mongoose.model('Company', companySchema);
export const AppUser = mongoose.model('AppUser', userSchema);
export const UserProfile = AppUser;
export const Product = mongoose.model('Product', productSchema);
export const LoginSession = mongoose.model('LoginSession', loginSessionSchema);
export const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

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
        thumbnail_url: normalizeUploadUrl(candidate.thumbnail_url as string | null | undefined),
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
