ALTER TABLE "events" ADD COLUMN "sync_discord" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "events" ADD COLUMN "discord_event_id" varchar;