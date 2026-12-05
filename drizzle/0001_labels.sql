CREATE TABLE "labels" (
	"id" serial PRIMARY KEY NOT NULL,
	"owner" text NOT NULL,
	"repo" text NOT NULL,
	"commit" char(40) NOT NULL,
	"path" text NOT NULL,
	"engine" text NOT NULL,
	"skills" jsonb NOT NULL,
	"skipped" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reads" (
	"id" serial PRIMARY KEY NOT NULL,
	"visitor" char(64) NOT NULL,
	"created_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "resolutions" (
	"owner" text NOT NULL,
	"repo" text NOT NULL,
	"ref" text NOT NULL,
	"commit" char(40) NOT NULL,
	"resolved_at" timestamp with time zone NOT NULL,
	CONSTRAINT "resolutions_owner_repo_ref_pk" PRIMARY KEY("owner","repo","ref")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "labels_identity" ON "labels" USING btree ("owner","repo","commit","path","engine");--> statement-breakpoint
CREATE INDEX "reads_visitor_time" ON "reads" USING btree ("visitor","created_at");