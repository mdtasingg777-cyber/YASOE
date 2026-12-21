CREATE TABLE "admin_mfa_challenges" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"purpose" varchar(16) NOT NULL,
	"pending_secret" text,
	"attempts" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "admin_mfa_challenges_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "admin_mfa_challenges_purpose_check" CHECK ("admin_mfa_challenges"."purpose" in ('login', 'setup')),
	CONSTRAINT "admin_mfa_challenges_attempts_check" CHECK ("admin_mfa_challenges"."attempts" >= 0)
);
--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "totp_secret" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "totp_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "totp_last_step" bigint;--> statement-breakpoint
ALTER TABLE "admin_mfa_challenges" ADD CONSTRAINT "admin_mfa_challenges_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "admin_mfa_challenges_user_idx" ON "admin_mfa_challenges" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "admin_mfa_challenges_expiry_idx" ON "admin_mfa_challenges" USING btree ("expires_at");--> statement-breakpoint
DELETE FROM "admin_sessions";