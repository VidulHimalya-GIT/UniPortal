CREATE TYPE "public"."digest_channel" AS ENUM('email', 'whatsapp');--> statement-breakpoint
CREATE TYPE "public"."digest_language" AS ENUM('en', 'si', 'ta');--> statement-breakpoint
CREATE TYPE "public"."digest_status" AS ENUM('sent', 'failed', 'skipped');--> statement-breakpoint
CREATE TABLE "digest_cache" (
	"key" text PRIMARY KEY NOT NULL,
	"language" "digest_language" NOT NULL,
	"summary" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "digest_deliveries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"channel" "digest_channel" NOT NULL,
	"language" "digest_language" NOT NULL,
	"status" "digest_status" NOT NULL,
	"notice_count" integer DEFAULT 0 NOT NULL,
	"summary" text,
	"error" text,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "digest_subscriptions" (
	"user_id" uuid PRIMARY KEY NOT NULL,
	"enabled" boolean DEFAULT true NOT NULL,
	"channel" "digest_channel" DEFAULT 'email' NOT NULL,
	"language" "digest_language" DEFAULT 'en' NOT NULL,
	"phone" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "planner_items" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"title" text NOT NULL,
	"on_date" date NOT NULL,
	"start_time" time NOT NULL,
	"end_time" time NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "digest_deliveries" ADD CONSTRAINT "digest_deliveries_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "digest_subscriptions" ADD CONSTRAINT "digest_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "planner_items" ADD CONSTRAINT "planner_items_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "digest_deliveries_user_idx" ON "digest_deliveries" USING btree ("user_id","sent_at");--> statement-breakpoint
CREATE INDEX "planner_items_user_date_idx" ON "planner_items" USING btree ("user_id","on_date");