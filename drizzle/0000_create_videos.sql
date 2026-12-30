CREATE TABLE "videos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"run_id" text,
	"status" text DEFAULT 'queued' NOT NULL,
	"settings" jsonb NOT NULL,
	"model_name" text NOT NULL,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"source_url" text,
	"storage_path" text,
	"media_type" text,
	"size_bytes" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hidden_at" timestamp with time zone,
	CONSTRAINT "videos_runId_unique" UNIQUE("run_id")
);
--> statement-breakpoint
CREATE INDEX "videos_user_id_created_at_index" ON "videos" USING btree ("user_id","created_at" DESC NULLS LAST);