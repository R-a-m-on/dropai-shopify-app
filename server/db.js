import { PrismaClient } from '@prisma/client';

export const prisma = new PrismaClient();

export async function getOrCreateAppConfig(defaults = {}) {
  const existing = await prisma.appConfig.findUnique({ where: { id: 'global' } });
  if (existing) return existing;
  return prisma.appConfig.create({
    data: {
      id: 'global',
      ...defaults,
    },
  });
}

export async function upsertShop(shopDomain, data = {}) {
  return prisma.shop.upsert({
    where: { shopDomain },
    update: { ...data, isActive: true, uninstalledAt: null },
    create: { shopDomain, ...data, isActive: true },
  });
}

export async function getShop(shopDomain) {
  return prisma.shop.findUnique({ where: { shopDomain } });
}

export async function logUsage({ shopId = null, type, meta = {} }) {
  try {
    return await prisma.usageLog.create({
      data: { shopId, type, metaJson: JSON.stringify(meta) },
    });
  } catch (e) {
    console.error('logUsage error', e.message);
    return null;
  }
}
