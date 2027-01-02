CREATE TABLE IF NOT EXISTS "pet_daily_progress" (
	"id" serial PRIMARY KEY NOT NULL,
	"user_id" integer NOT NULL,
	"date_key" varchar(10) NOT NULL,
	"missions" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"chest_claimed" boolean DEFAULT false NOT NULL,
	"coins_earned_games" integer DEFAULT 0 NOT NULL,
	"updated_at" timestamp DEFAULT current_timestamp NOT NULL,
	CONSTRAINT "pet_daily_user_date_idx" UNIQUE("user_id","date_key")
);
--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "xp" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "level" integer DEFAULT 1 NOT NULL;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "care_streak" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "last_care_date" varchar(10);--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "last_daily_gift_date" varchar(10);--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "last_petted_at" timestamp;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "total_interactions" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "hospitalized_at" timestamp;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "hospital_recovery_ends_at" timestamp;--> statement-breakpoint
ALTER TABLE "pets" ADD COLUMN "hospital_reason" varchar(64);--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pet_daily_progress" ADD CONSTRAINT "pet_daily_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
