-- ═══════════════════════════════════════════════════════════════════════
-- MOOD CASE (/fundas) — tablas de stock de fundas sublimadas.
-- Tablas NUEVAS con prefijo mc_. No modifica ninguna tabla existente.
-- Se puede correr una sola vez en el SQL Editor de Supabase.
-- ═══════════════════════════════════════════════════════════════════════

-- CreateEnum
CREATE TYPE "mc_finish" AS ENUM ('MATE', 'BRILLOSA');

-- CreateTable
CREATE TABLE "mc_model" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "order" INTEGER NOT NULL DEFAULT 0,
    "active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "mc_model_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_stock" (
    "id" TEXT NOT NULL,
    "finish" "mc_finish" NOT NULL,
    "modelId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "mc_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_stock_movement" (
    "id" TEXT NOT NULL,
    "stockId" TEXT NOT NULL,
    "delta" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "orderId" TEXT,
    "note" TEXT,
    "createdBy" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mc_stock_movement_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_design" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "description" TEXT NOT NULL DEFAULT '',
    "imagesBrillosa" TEXT[],
    "imagesMate" TEXT[],
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mc_design_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_ready_stock" (
    "id" TEXT NOT NULL,
    "designId" TEXT NOT NULL,
    "finish" "mc_finish" NOT NULL,
    "modelId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "mc_ready_stock_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "mc_order_line" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "designId" TEXT NOT NULL,
    "finish" "mc_finish" NOT NULL,
    "modelId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL,
    "fromReady" INTEGER NOT NULL DEFAULT 0,
    "fromBlank" INTEGER NOT NULL DEFAULT 0,
    "unitPrice" DECIMAL(65,30) NOT NULL,
    "releasedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "mc_order_line_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "mc_model_slug_key" ON "mc_model"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "mc_stock_finish_modelId_key" ON "mc_stock"("finish", "modelId");

-- CreateIndex
CREATE INDEX "mc_stock_movement_stockId_createdAt_idx" ON "mc_stock_movement"("stockId", "createdAt");

-- CreateIndex
CREATE UNIQUE INDEX "mc_design_slug_key" ON "mc_design"("slug");

-- CreateIndex
CREATE UNIQUE INDEX "mc_ready_stock_designId_finish_modelId_key" ON "mc_ready_stock"("designId", "finish", "modelId");

-- CreateIndex
CREATE INDEX "mc_order_line_orderId_idx" ON "mc_order_line"("orderId");

-- AddForeignKey
ALTER TABLE "mc_stock" ADD CONSTRAINT "mc_stock_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "mc_model"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_stock_movement" ADD CONSTRAINT "mc_stock_movement_stockId_fkey" FOREIGN KEY ("stockId") REFERENCES "mc_stock"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_ready_stock" ADD CONSTRAINT "mc_ready_stock_designId_fkey" FOREIGN KEY ("designId") REFERENCES "mc_design"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_ready_stock" ADD CONSTRAINT "mc_ready_stock_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "mc_model"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_order_line" ADD CONSTRAINT "mc_order_line_designId_fkey" FOREIGN KEY ("designId") REFERENCES "mc_design"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "mc_order_line" ADD CONSTRAINT "mc_order_line_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "mc_model"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ── Reglas extra (no las genera Prisma) ───────────────────────────────
-- El stock nunca puede quedar negativo: aunque falle el código, la base lo frena.
ALTER TABLE "mc_stock"       ADD CONSTRAINT "mc_stock_quantity_nonneg"       CHECK ("quantity" >= 0);
ALTER TABLE "mc_ready_stock" ADD CONSTRAINT "mc_ready_stock_quantity_nonneg" CHECK ("quantity" >= 0);
ALTER TABLE "mc_order_line"  ADD CONSTRAINT "mc_order_line_quantity_pos"     CHECK ("quantity" > 0);

-- Seguridad: Supabase expone por API las tablas de "public". Con RLS activado y
-- SIN políticas, nadie puede leerlas/escribirlas por esa API. La app usa la
-- conexión directa de Prisma (rol postgres), que no se ve afectada por RLS.
ALTER TABLE "mc_model"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mc_stock"          ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mc_stock_movement" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mc_design"         ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mc_ready_stock"    ENABLE ROW LEVEL SECURITY;
ALTER TABLE "mc_order_line"     ENABLE ROW LEVEL SECURITY;

-- ── Datos iniciales (informados por la dueña, 14/12/2026) ─────────────
-- 7 modelos. Por modelo: 2 mate y el resto brillosa.
INSERT INTO "mc_model" ("id", "name", "slug", "order") VALUES
  ('mc_model_17promax', 'iPhone 17 Pro Max', '17-pro-max', 1),
  ('mc_model_17pro',    'iPhone 17 Pro',     '17-pro',     2),
  ('mc_model_17',       'iPhone 17',         '17',         3),
  ('mc_model_16',       'iPhone 16',         '16',         4),
  ('mc_model_16pro',    'iPhone 16 Pro',     '16-pro',     5),
  ('mc_model_15pro',    'iPhone 15 Pro',     '15-pro',     6),
  ('mc_model_13',       'iPhone 13',         '13',         7);

INSERT INTO "mc_stock" ("id", "finish", "modelId", "quantity", "updatedAt") VALUES
  ('mc_stock_17promax_mate', 'MATE',     'mc_model_17promax', 2, now()),
  ('mc_stock_17promax_bri',  'BRILLOSA', 'mc_model_17promax', 8, now()),
  ('mc_stock_17pro_mate',    'MATE',     'mc_model_17pro',    2, now()),
  ('mc_stock_17pro_bri',     'BRILLOSA', 'mc_model_17pro',    8, now()),
  ('mc_stock_17_mate',       'MATE',     'mc_model_17',       2, now()),
  ('mc_stock_17_bri',        'BRILLOSA', 'mc_model_17',       3, now()),
  ('mc_stock_16_mate',       'MATE',     'mc_model_16',       2, now()),
  ('mc_stock_16_bri',        'BRILLOSA', 'mc_model_16',       8, now()),
  ('mc_stock_16pro_mate',    'MATE',     'mc_model_16pro',    2, now()),
  ('mc_stock_16pro_bri',     'BRILLOSA', 'mc_model_16pro',    3, now()),
  ('mc_stock_15pro_mate',    'MATE',     'mc_model_15pro',    2, now()),
  ('mc_stock_15pro_bri',     'BRILLOSA', 'mc_model_15pro',    3, now()),
  ('mc_stock_13_mate',       'MATE',     'mc_model_13',       2, now()),
  ('mc_stock_13_bri',        'BRILLOSA', 'mc_model_13',       4, now());

-- Historial: una entrada de "stock inicial" por cada fila cargada arriba.
INSERT INTO "mc_stock_movement" ("id", "stockId", "delta", "reason", "note")
SELECT 'mcm_init_' || "id", "id", "quantity", 'PURCHASE', 'Stock inicial informado por la dueña'
FROM "mc_stock";
