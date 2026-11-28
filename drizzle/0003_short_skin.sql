ALTER TABLE "students" ADD COLUMN "recovery_code_hash" text;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "recovery_code_created_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "self_resets" integer DEFAULT 0 NOT NULL;