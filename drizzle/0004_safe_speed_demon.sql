ALTER TABLE "students" ADD COLUMN "email_reset_code_hash" text;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "email_reset_expires_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "students" ADD COLUMN "email_reset_sent_at" timestamp with time zone;