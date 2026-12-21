ALTER TYPE "bff"."Papel" RENAME TO "Role";
ALTER TYPE "bff"."Role" RENAME VALUE 'GESTOR' TO 'MANAGER';

ALTER TABLE "bff"."usuarios" RENAME TO "users";
ALTER TABLE "bff"."users" RENAME COLUMN "senhaHash" TO "passwordHash";
ALTER TABLE "bff"."users" RENAME COLUMN "papel" TO "role";
ALTER TABLE "bff"."users" RENAME COLUMN "regional" TO "region";
ALTER TABLE "bff"."users" RENAME CONSTRAINT "usuarios_pkey" TO "users_pkey";
ALTER INDEX "bff"."usuarios_email_key" RENAME TO "users_email_key";

ALTER TABLE "bff"."users" DROP CONSTRAINT "usuarios_papel_regional_check";
ALTER TABLE "bff"."users" ADD CONSTRAINT "users_role_region_check" CHECK (
  ("role" = 'AUDITOR' AND "region" IS NOT NULL AND length(btrim("region")) > 0)
  OR ("role" = 'MANAGER' AND "region" IS NULL)
);
