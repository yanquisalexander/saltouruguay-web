CREATE TABLE IF NOT EXISTS "pet_duo_matches" (
	"id" serial PRIMARY KEY NOT NULL,
	"instance_id" varchar(64) NOT NULL,
	"player1_id" integer NOT NULL,
	"player2_id" integer,
	"player1_choice" varchar(16),
	"player2_choice" varchar(16),
	"player1_score" integer DEFAULT 0 NOT NULL,
	"player2_score" integer DEFAULT 0 NOT NULL,
	"round" integer DEFAULT 1 NOT NULL,
	"status" varchar(16) DEFAULT 'waiting' NOT NULL,
	"winner_id" integer,
	"created_at" timestamp DEFAULT current_timestamp NOT NULL,
	"updated_at" timestamp DEFAULT current_timestamp NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pet_duo_matches" ADD CONSTRAINT "pet_duo_matches_player1_id_users_id_fk" FOREIGN KEY ("player1_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pet_duo_matches" ADD CONSTRAINT "pet_duo_matches_player2_id_users_id_fk" FOREIGN KEY ("player2_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "pet_duo_matches" ADD CONSTRAINT "pet_duo_matches_winner_id_users_id_fk" FOREIGN KEY ("winner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
