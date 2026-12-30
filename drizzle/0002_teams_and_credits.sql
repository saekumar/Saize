CREATE TABLE "credit_ledger" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"org_id" text NOT NULL,
	"kind" text NOT NULL,
	"amount" integer NOT NULL,
	"reference" text NOT NULL,
	"note" text NOT NULL,
	"user_name" text,
	"expires_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "credit_ledger_reference_unique" UNIQUE("reference"),
	CONSTRAINT "credit_ledger_sign" CHECK (("credit_ledger"."kind" in ('grant', 'refund')) = ("credit_ledger"."amount" > 0))
);
--> statement-breakpoint
CREATE TABLE "generations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"org_id" text NOT NULL,
	"user_id" text NOT NULL,
	"user_name" text NOT NULL,
	"run_id" text,
	"status" text DEFAULT 'queued' NOT NULL,
	"request" jsonb NOT NULL,
	"fingerprint" text NOT NULL,
	"model_name" text NOT NULL,
	"cost" integer NOT NULL,
	"warnings" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"error" text,
	"interaction_id" text,
	"seconds" real,
	"source_url" text,
	"storage_path" text,
	"media_type" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"hidden_at" timestamp with time zone,
	CONSTRAINT "generations_runId_unique" UNIQUE("run_id")
);
--> statement-breakpoint
CREATE INDEX "credit_ledger_org_id_created_at_index" ON "credit_ledger" USING btree ("org_id","created_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "generations_org_id_created_at_index" ON "generations" USING btree ("org_id","created_at" DESC NULLS LAST);