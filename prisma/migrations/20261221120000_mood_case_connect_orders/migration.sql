-- ═══════════════════════════════════════════════════════════════════════
-- MOOD CASE — conecta las tablas mc_* con Product y Order.
-- Segunda migración: SOLO agrega columnas/índices/FKs a tablas mc_*.
-- No modifica "Product" ni "Order" (las FKs apuntan hacia ellas).
-- Requiere haber corrido antes 20261220120000_mood_case_stock.
-- ═══════════════════════════════════════════════════════════════════════

-- AlterTable
ALTER TABLE "mc_design" ADD COLUMN     "productId" TEXT;

-- AlterTable
ALTER TABLE "mc_order_line" ADD COLUMN     "consumedAt" TIMESTAMP(3),
ADD COLUMN     "stockShortage" BOOLEAN NOT NULL DEFAULT false;

-- CreateIndex
CREATE UNIQUE INDEX "mc_design_productId_key" ON "mc_design"("productId");

-- AddForeignKey
ALTER TABLE "mc_design" ADD CONSTRAINT "mc_design_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_order_line" ADD CONSTRAINT "mc_order_line_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE;

