-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "bff";

-- CreateEnum
CREATE TYPE "bff"."Papel" AS ENUM ('AUDITOR', 'GESTOR');

-- CreateTable
CREATE TABLE "bff"."usuarios" (
    "id" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" "bff"."Papel" NOT NULL,
    "regional" TEXT,

    CONSTRAINT "usuarios_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "usuarios_email_key" ON "bff"."usuarios"("email");


ALTER TABLE "bff"."usuarios" ADD CONSTRAINT "usuarios_papel_regional_check" CHECK (
  ("papel" = 'AUDITOR' AND "regional" IS NOT NULL AND length(btrim("regional")) > 0)
  OR ("papel" = 'GESTOR' AND "regional" IS NULL)
);
