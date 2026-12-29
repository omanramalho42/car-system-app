CREATE TYPE "public"."invite_kind" AS ENUM('operator', 'customer');--> statement-breakpoint
CREATE TYPE "public"."measurement_item" AS ENUM('battery', 'tires', 'brakes', 'oil');--> statement-breakpoint
CREATE TYPE "public"."task_status" AS ENUM('todo', 'doing', 'done');--> statement-breakpoint
CREATE TYPE "public"."vehicle_ownership" AS ENUM('shop', 'customer');--> statement-breakpoint
CREATE TABLE "equipment_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"equipment_id" uuid NOT NULL,
	"health" integer,
	"note" text DEFAULT '' NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "equipment_logs_health_check" CHECK ("equipment_logs"."health" between 0 and 100)
);
--> statement-breakpoint
CREATE TABLE "shop_equipment" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"name" text NOT NULL,
	"brand" text,
	"serial" text,
	"next_maintenance_on" date,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_invites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"kind" "invite_kind" NOT NULL,
	"vehicle_id" uuid,
	"specialties" text[] DEFAULT '{}' NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"used_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shop_invites_token_hash_unique" UNIQUE("token_hash"),
	CONSTRAINT "shop_invites_vehicle_check" CHECK (("shop_invites"."kind" = 'customer') = ("shop_invites"."vehicle_id" is not null))
);
--> statement-breakpoint
CREATE TABLE "shop_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"vehicle_id" uuid,
	"assignee_id" text,
	"title" text NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"status" "task_status" DEFAULT 'todo' NOT NULL,
	"due_on" date,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "shop_vehicles" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"shop_id" uuid NOT NULL,
	"ownership" "vehicle_ownership" NOT NULL,
	"make" text NOT NULL,
	"model" text NOT NULL,
	"year" integer NOT NULL,
	"plate" text,
	"mileage" integer,
	"notes" text DEFAULT '' NOT NULL,
	"customer_name" text,
	"customer_phone" text,
	"customer_user_id" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vehicle_measurements" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"vehicle_id" uuid NOT NULL,
	"item" "measurement_item" NOT NULL,
	"percent" integer NOT NULL,
	"measured_on" date NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "vehicle_measurements_percent_check" CHECK ("vehicle_measurements"."percent" between 0 and 100)
);
--> statement-breakpoint
ALTER TABLE "shop_members" ADD COLUMN "specialties" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "shops" ADD COLUMN "theme" jsonb DEFAULT '{"accent":"blue","layout":"cover","background":"plain","logoUrl":null,"coverUrl":null,"backgroundUrl":null}'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "equipment_logs" ADD CONSTRAINT "equipment_logs_equipment_id_shop_equipment_id_fk" FOREIGN KEY ("equipment_id") REFERENCES "public"."shop_equipment"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "equipment_logs" ADD CONSTRAINT "equipment_logs_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_equipment" ADD CONSTRAINT "shop_equipment_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_invites" ADD CONSTRAINT "shop_invites_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_invites" ADD CONSTRAINT "shop_invites_vehicle_id_shop_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."shop_vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_tasks" ADD CONSTRAINT "shop_tasks_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_tasks" ADD CONSTRAINT "shop_tasks_vehicle_id_shop_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."shop_vehicles"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_tasks" ADD CONSTRAINT "shop_tasks_assignee_id_user_id_fk" FOREIGN KEY ("assignee_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_vehicles" ADD CONSTRAINT "shop_vehicles_shop_id_shops_id_fk" FOREIGN KEY ("shop_id") REFERENCES "public"."shops"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "shop_vehicles" ADD CONSTRAINT "shop_vehicles_customer_user_id_user_id_fk" FOREIGN KEY ("customer_user_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_measurements" ADD CONSTRAINT "vehicle_measurements_vehicle_id_shop_vehicles_id_fk" FOREIGN KEY ("vehicle_id") REFERENCES "public"."shop_vehicles"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vehicle_measurements" ADD CONSTRAINT "vehicle_measurements_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "equipment_logs_equipment_idx" ON "equipment_logs" USING btree ("equipment_id","created_at");--> statement-breakpoint
CREATE INDEX "shop_equipment_shop_idx" ON "shop_equipment" USING btree ("shop_id");--> statement-breakpoint
CREATE INDEX "shop_tasks_shop_idx" ON "shop_tasks" USING btree ("shop_id","status");--> statement-breakpoint
CREATE INDEX "shop_tasks_assignee_idx" ON "shop_tasks" USING btree ("assignee_id");--> statement-breakpoint
CREATE UNIQUE INDEX "shop_vehicles_plate_idx" ON "shop_vehicles" USING btree ("shop_id","plate");--> statement-breakpoint
CREATE INDEX "shop_vehicles_customer_idx" ON "shop_vehicles" USING btree ("customer_user_id");--> statement-breakpoint
CREATE INDEX "vehicle_measurements_vehicle_idx" ON "vehicle_measurements" USING btree ("vehicle_id","measured_on");