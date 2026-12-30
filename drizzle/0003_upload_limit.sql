CREATE TABLE "uploads" (
	"path" text PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"bytes" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "uploads_org_id_created_at_index" ON "uploads" USING btree ("org_id","created_at");