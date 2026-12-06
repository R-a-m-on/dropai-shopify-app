-- CreateTable
CREATE TABLE "Shop" (
    "id" TEXT NOT NULL,
    "shopDomain" TEXT NOT NULL,
    "accessToken" TEXT,
    "scope" TEXT,
    "installedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalledAt" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "plan" TEXT NOT NULL DEFAULT 'free',
    "billingId" TEXT,
    "billingStatus" TEXT DEFAULT 'none',
    "aiProvider" TEXT DEFAULT 'openai',
    "aiApiKey" TEXT,
    "aiModel" TEXT DEFAULT 'gpt-4o-mini',
    "aiBaseUrl" TEXT DEFAULT 'https://api.openai.com/v1',
    "settingsJson" TEXT DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Shop_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ImportedProduct" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "sourceProductId" TEXT,
    "sourceUrl" TEXT,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "price" DOUBLE PRECISION,
    "compareAtPrice" DOUBLE PRECISION,
    "currency" TEXT DEFAULT 'EUR',
    "imagesJson" TEXT DEFAULT '[]',
    "variantsJson" TEXT DEFAULT '[]',
    "tags" TEXT,
    "supplierName" TEXT,
    "shippingInfo" TEXT,
    "rawJson" TEXT,
    "status" TEXT NOT NULL DEFAULT 'draft',
    "shopifyProductId" TEXT,
    "shopifyHandle" TEXT,
    "pushedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ImportedProduct_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "SupplierLink" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "supplier" TEXT NOT NULL,
    "name" TEXT,
    "apiKey" TEXT,
    "apiSecret" TEXT,
    "accessToken" TEXT,
    "extraJson" TEXT DEFAULT '{}',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SupplierLink_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "OrderMap" (
    "id" TEXT NOT NULL,
    "shopId" TEXT NOT NULL,
    "shopifyOrderId" TEXT NOT NULL,
    "shopifyOrderName" TEXT,
    "supplier" TEXT,
    "supplierOrderId" TEXT,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "trackingNumber" TEXT,
    "trackingUrl" TEXT,
    "carrier" TEXT,
    "customerName" TEXT,
    "totalPrice" DOUBLE PRECISION,
    "currency" TEXT DEFAULT 'EUR',
    "lineItemsJson" TEXT DEFAULT '[]',
    "shippingAddressJson" TEXT DEFAULT '{}',
    "notes" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "OrderMap_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "UsageLog" (
    "id" TEXT NOT NULL,
    "shopId" TEXT,
    "type" TEXT NOT NULL,
    "metaJson" TEXT DEFAULT '{}',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "UsageLog_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "AppConfig" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "appName" TEXT NOT NULL DEFAULT 'DropAI',
    "versionName" TEXT NOT NULL DEFAULT '1.0.0',
    "appUrl" TEXT NOT NULL DEFAULT '',
    "embedded" BOOLEAN NOT NULL DEFAULT true,
    "billingEnabled" BOOLEAN NOT NULL DEFAULT true,
    "forceFreeMode" BOOLEAN NOT NULL DEFAULT false,
    "freePlanName" TEXT NOT NULL DEFAULT 'Free',
    "proPlanName" TEXT NOT NULL DEFAULT 'Pro',
    "businessPlanName" TEXT NOT NULL DEFAULT 'Business',
    "proPrice" DOUBLE PRECISION NOT NULL DEFAULT 9.99,
    "businessPrice" DOUBLE PRECISION NOT NULL DEFAULT 29.99,
    "currency" TEXT NOT NULL DEFAULT 'EUR',
    "trialDays" INTEGER NOT NULL DEFAULT 7,
    "maxImportsFree" INTEGER NOT NULL DEFAULT 50,
    "maxImportsPro" INTEGER NOT NULL DEFAULT 500,
    "maxImportsBusiness" INTEGER NOT NULL DEFAULT 5000,
    "aiEnabled" BOOLEAN NOT NULL DEFAULT true,
    "payoutProvider" TEXT NOT NULL DEFAULT 'paypal',
    "payoutPaypalEmail" TEXT,
    "payoutStripeAccount" TEXT,
    "payoutBankInfo" TEXT,
    "supportEmail" TEXT DEFAULT '',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "AppConfig_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Shop_shopDomain_key" ON "Shop"("shopDomain");

-- CreateIndex
CREATE INDEX "ImportedProduct_shopId_idx" ON "ImportedProduct"("shopId");

-- CreateIndex
CREATE INDEX "ImportedProduct_source_idx" ON "ImportedProduct"("source");

-- CreateIndex
CREATE INDEX "SupplierLink_shopId_idx" ON "SupplierLink"("shopId");

-- CreateIndex
CREATE UNIQUE INDEX "SupplierLink_shopId_supplier_key" ON "SupplierLink"("shopId", "supplier");

-- CreateIndex
CREATE INDEX "OrderMap_shopId_idx" ON "OrderMap"("shopId");

-- CreateIndex
CREATE INDEX "OrderMap_shopifyOrderId_idx" ON "OrderMap"("shopifyOrderId");

-- CreateIndex
CREATE INDEX "UsageLog_shopId_idx" ON "UsageLog"("shopId");

-- CreateIndex
CREATE INDEX "UsageLog_type_idx" ON "UsageLog"("type");

-- AddForeignKey
ALTER TABLE "ImportedProduct" ADD CONSTRAINT "ImportedProduct_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "SupplierLink" ADD CONSTRAINT "SupplierLink_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "OrderMap" ADD CONSTRAINT "OrderMap_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "UsageLog" ADD CONSTRAINT "UsageLog_shopId_fkey" FOREIGN KEY ("shopId") REFERENCES "Shop"("id") ON DELETE SET NULL ON UPDATE CASCADE;
