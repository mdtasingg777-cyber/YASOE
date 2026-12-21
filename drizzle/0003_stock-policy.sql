ALTER TABLE "orders" ADD COLUMN "stock_deducted" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "stock_restored" boolean DEFAULT false NOT NULL;