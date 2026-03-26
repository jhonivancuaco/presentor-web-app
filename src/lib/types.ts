import type { UserRole } from './roles';

export interface User {
  id: string;
  email: string;
  created_at: string;
}

export interface Company {
  id: string;
  name: string;
  logo_url: string | null;
  theme_color: string;
  created_at: string;
  updated_at: string;
}

export interface UserProfile {
  id: string;
  username?: string | null;
  email?: string;
  name: string;
  oppi?: string | null;
  team?: string | null;
  secret_password?: string | null;
  role: UserRole;
  base_role?: UserRole;
  company_id: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductAttachment {
  name: string;
  url: string;
}

export interface Product {
  id: string;
  name: string;
  brand: string | null;
  category: string | null;
  description: string | null;
  image_url: string | null;
  attachments: ProductAttachment[];
  company_id: string;
  created_at: string;
  updated_at: string;
}

export interface SessionData {
  user: User;
  profile: UserProfile;
  company: Company | null;
}

export interface LoginSession {
  id: string;
  session_id: string;
  company_id: string;
  company_name: string;
  user_id: string;
  user_name: string;
  user_email: string;
  username?: string | null;
  role: string;
  method: string;
  source: string;
  created_at: string;
}
