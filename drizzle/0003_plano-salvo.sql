ALTER TABLE "activities" ADD COLUMN IF NOT EXISTS "plan_saved_at" timestamp with time zone;
--> statement-breakpoint
-- Planos salvos antes desta coluna: os que a tela já reconhecia, por ter etapa aprovada ou com tempo registrado.
UPDATE "activities" SET "plan_saved_at" = now()
WHERE "plan_saved_at" IS NULL AND EXISTS (
  SELECT 1 FROM "activity_steps" AS "step"
  WHERE "step"."activity_id" = "activities"."id" AND ("step"."approved_at" IS NOT NULL OR "step"."actual_minutes" > 0)
);
