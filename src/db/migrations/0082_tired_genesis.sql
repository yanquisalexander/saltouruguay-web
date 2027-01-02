ALTER TABLE "pet_houses" ADD COLUMN "rooms" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "pet_houses" ADD COLUMN "current_room" varchar(32) DEFAULT 'living' NOT NULL;