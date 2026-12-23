CREATE TABLE "class_feedback_responses" (
	"class_id" uuid NOT NULL,
	"email" text NOT NULL,
	"booking_id" uuid NOT NULL,
	"answers" jsonb NOT NULL,
	"submitted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "class_feedback_responses_class_id_email_pk" PRIMARY KEY("class_id","email")
);
--> statement-breakpoint
ALTER TABLE "classes" ADD COLUMN "automatic_feedback_email" boolean DEFAULT true NOT NULL;--> statement-breakpoint
ALTER TABLE "class_feedback_responses" ADD CONSTRAINT "class_feedback_responses_class_id_classes_id_fk" FOREIGN KEY ("class_id") REFERENCES "public"."classes"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "class_feedback_responses" ADD CONSTRAINT "class_feedback_responses_booking_id_bookings_id_fk" FOREIGN KEY ("booking_id") REFERENCES "public"."bookings"("id") ON DELETE restrict ON UPDATE no action;
--> statement-breakpoint
-- Only classes ending on or after rollout qualify for automatic invitations.
INSERT INTO "settings" ("key", "value") VALUES ('class_feedback_rollout', to_jsonb(now()));
