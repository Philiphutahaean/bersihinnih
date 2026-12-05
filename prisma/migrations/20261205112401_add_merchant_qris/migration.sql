-- AlterTable
ALTER TABLE "Payment" ADD COLUMN     "proofUrl" TEXT;

-- AlterTable
ALTER TABLE "StoreSetting" ADD COLUMN     "qrisMerchantName" TEXT,
ADD COLUMN     "qrisStaticPayload" TEXT;
