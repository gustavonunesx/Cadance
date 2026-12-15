CREATE TABLE IF NOT EXISTS "activities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"description" text,
	"category" text NOT NULL,
	"client_label" text,
	"deadline" date,
	"priority" text DEFAULT 'media' NOT NULL,
	"status" text DEFAULT 'ativo' NOT NULL,
	"ai_justification" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activities_id_user_key" UNIQUE("id","user_id"),
	CONSTRAINT "activities_category_values" CHECK ("activities"."category" in ('estudo', 'academico', 'cliente', 'pessoal')),
	CONSTRAINT "activities_priority_values" CHECK ("activities"."priority" in ('alta', 'media', 'baixa')),
	CONSTRAINT "activities_status_values" CHECK ("activities"."status" in ('ativo', 'pausado', 'concluido'))
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "activity_steps" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"activity_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"order_index" integer NOT NULL,
	"title" text NOT NULL,
	"estimated_minutes" integer,
	"actual_minutes" integer DEFAULT 0 NOT NULL,
	"difficulty" text DEFAULT 'media' NOT NULL,
	"status" text DEFAULT 'pendente' NOT NULL,
	"needs_clarification" boolean DEFAULT false NOT NULL,
	"confidence" text,
	"approved_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "activity_steps_id_user_key" UNIQUE("id","user_id"),
	CONSTRAINT "activity_steps_estimated_minutes_range" CHECK ("activity_steps"."estimated_minutes" between 1 and 480),
	CONSTRAINT "activity_steps_actual_minutes_range" CHECK ("activity_steps"."actual_minutes" >= 0),
	CONSTRAINT "activity_steps_difficulty_values" CHECK ("activity_steps"."difficulty" in ('leve', 'media', 'pesada')),
	CONSTRAINT "activity_steps_status_values" CHECK ("activity_steps"."status" in ('pendente', 'em_andamento', 'concluida')),
	CONSTRAINT "activity_steps_confidence_values" CHECK ("activity_steps"."confidence" in ('alta', 'media', 'baixa')),
	CONSTRAINT "etapa_aprovada_tem_estimativa" CHECK ("activity_steps"."approved_at" is null or "activity_steps"."estimated_minutes" is not null)
);
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "execution_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"step_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"session_key" uuid NOT NULL,
	"reason" text,
	"note" text,
	"planned_minutes" integer NOT NULL,
	"actual_minutes" integer NOT NULL,
	"logged_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "execution_logs_user_session_key" UNIQUE("user_id","session_key"),
	CONSTRAINT "execution_logs_reason_values" CHECK ("execution_logs"."reason" in ('faltou_tempo', 'mais_dificil_que_esperado', 'compromisso_inesperado', 'cansaco', 'mudanca_prioridade', 'outro')),
	CONSTRAINT "execution_logs_planned_minutes_range" CHECK ("execution_logs"."planned_minutes" >= 0),
	CONSTRAINT "execution_logs_actual_minutes_range" CHECK ("execution_logs"."actual_minutes" between 1 and 480)
);
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "activities" ADD CONSTRAINT "activities_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "activity_steps" ADD CONSTRAINT "activity_steps_activity_fk" FOREIGN KEY ("activity_id","user_id") REFERENCES "public"."activities"("id","user_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
	ALTER TABLE "execution_logs" ADD CONSTRAINT "execution_logs_step_fk" FOREIGN KEY ("step_id","user_id") REFERENCES "public"."activity_steps"("id","user_id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
	WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activities_user_id_idx" ON "activities" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "activity_steps_user_activity_idx" ON "activity_steps" USING btree ("user_id","activity_id");--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "execution_logs_step_user_idx" ON "execution_logs" USING btree ("step_id","user_id");
