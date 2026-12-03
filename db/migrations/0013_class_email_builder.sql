CREATE TABLE "class_email_campaigns" (
	"id" uuid PRIMARY KEY NOT NULL,
	"class_id" uuid NOT NULL,
	"subject" text NOT NULL,
	"html" text NOT NULL,
	"attachment_ids" uuid[] NOT NULL,
	"class_values" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "class_email_drafts" (
	"class_id" uuid PRIMARY KEY NOT NULL,
	"subject" text NOT NULL,
	"design" jsonb NOT NULL,
	"attachment_ids" uuid[] NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "class_email_campaigns" ADD CONSTRAINT "class_email_campaigns_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_email_drafts" ADD CONSTRAINT "class_email_drafts_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;