import { NextRequest, NextResponse } from 'next/server';
import { connectToDatabase } from '../../../../src/server/db';
import { LoginSession, Product, UserProfile } from '../../../../src/server/models';
import { getAccessContext } from '../../../../src/server/access';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(request: NextRequest) {
  await connectToDatabase();

  const access = await getAccessContext(request);
  if (!access) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  if (!access.companyId) {
    return NextResponse.json({
      totalUsers: 0,
      totalProducts: 0,
      recentActivity: 0,
      recentActivities: [],
    });
  }

  const [totalUsers, totalProducts, totalSessions, recentUsers, recentProducts, recentSessions] = await Promise.all([
    UserProfile.countDocuments({ company_id: access.companyId }),
    Product.countDocuments({ company_id: access.companyId }),
    LoginSession.countDocuments({ company_id: access.companyId }),
    UserProfile.find({ company_id: access.companyId }).sort({ created_at: -1 }).limit(3),
    Product.find({ company_id: access.companyId }).sort({ created_at: -1 }).limit(3),
    LoginSession.find({ company_id: access.companyId }).sort({ created_at: -1 }).limit(5),
  ]);

  const recentActivities = [
    ...recentSessions.map((session) => ({
      id: `session:${session._id}`,
      title: `${session.user_name} signed in`,
      description: `${session.role} access via ${session.method}`,
      created_at: new Date(session.created_at).toISOString(),
      kind: 'session' as const,
    })),
    ...recentUsers.map((user) => ({
      id: `user:${user._id}`,
      title: `${user.name || user.username || user.email} joined the company`,
      description: `${user.role} user added`,
      created_at: new Date(user.created_at).toISOString(),
      kind: 'user' as const,
    })),
    ...recentProducts.map((product) => ({
      id: `product:${product._id}`,
      title: `${product.name} was added`,
      description: `${product.brand || 'Unbranded product'} in ${product.category || 'general catalog'}`,
      created_at: new Date(product.created_at).toISOString(),
      kind: 'product' as const,
    })),
  ]
    .sort((left, right) => new Date(right.created_at).getTime() - new Date(left.created_at).getTime())
    .slice(0, 6);

  const activityScore = Math.min(99, totalSessions * 8 + totalProducts * 5 + totalUsers * 4);

  return NextResponse.json({
    totalUsers,
    totalProducts,
    recentActivity: activityScore,
    recentActivities,
  });
}
