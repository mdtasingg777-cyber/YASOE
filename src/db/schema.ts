import { pgTable, pgEnum, uuid, varchar, text, boolean, integer, bigint, timestamp, numeric, jsonb, customType, index, uniqueIndex, check } from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const roleEnum = pgEnum("admin_role", ["owner", "administrator", "staff"]);
export const productStatusEnum = pgEnum("product_status", ["draft", "published", "archived"]);
export const orderStatusEnum = pgEnum("order_status", ["pending_whatsapp", "confirmed", "processing", "shipped", "delivered", "cancelled"]);
export const paymentStatusEnum = pgEnum("payment_status", ["unpaid", "pending", "verified", "refunded"]);
const bytea = customType<{ data: Buffer; driverData: Buffer }>({ dataType: () => "bytea" });
const created = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();
const updated = () => timestamp("updated_at", { withTimezone: true }).notNull().defaultNow();

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(), email: varchar("email", { length: 320 }).notNull().unique(),
  passwordHash: text("password_hash").notNull(), name: varchar("name", { length: 160 }).notNull(),
  role: roleEnum("role").notNull().default("staff"), active: boolean("active").notNull().default(true),
  totpSecret: text("totp_secret"), totpEnabled: boolean("totp_enabled").notNull().default(false),
  totpLastStep: bigint("totp_last_step", { mode: "number" }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }), createdAt: created(), updatedAt: updated(),
}, (t) => [index("users_role_idx").on(t.role)]);
export const adminSessions = pgTable("admin_sessions", {
  id: uuid("id").defaultRandom().primaryKey(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), createdAt: created(),
}, (t) => [index("sessions_user_idx").on(t.userId), index("sessions_expiry_idx").on(t.expiresAt)]);
export const authRateLimits = pgTable("auth_rate_limits", {
  key: varchar("key", { length: 64 }).primaryKey(), attempts: integer("attempts").notNull().default(0),
  windowStartedAt: timestamp("window_started_at", { withTimezone: true }).notNull(), updatedAt: updated(),
}, (t) => [check("auth_rate_limits_attempts_check", sql`${t.attempts} >= 0`), index("auth_rate_limits_window_idx").on(t.windowStartedAt)]);
export const adminMfaChallenges = pgTable("admin_mfa_challenges", {
  id: uuid("id").defaultRandom().primaryKey(), userId: uuid("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  tokenHash: text("token_hash").notNull().unique(), purpose: varchar("purpose", { length: 16 }).notNull(),
  pendingSecret: text("pending_secret"), attempts: integer("attempts").notNull().default(0),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(), createdAt: created(),
}, (t) => [index("admin_mfa_challenges_user_idx").on(t.userId), index("admin_mfa_challenges_expiry_idx").on(t.expiresAt), check("admin_mfa_challenges_purpose_check", sql`${t.purpose} in ('login', 'setup')`), check("admin_mfa_challenges_attempts_check", sql`${t.attempts} >= 0`)]);
export const categories = pgTable("categories", {
  id: uuid("id").defaultRandom().primaryKey(), parentId: uuid("parent_id").references((): any => categories.id, { onDelete: "set null" }), name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 160 }).notNull().unique(), description: text("description"), imageUrl: text("image_url"), bannerUrl: text("banner_url"),
  active: boolean("active").notNull().default(true), sortOrder: integer("sort_order").notNull().default(0), seoTitle: text("seo_title"), seoDescription: text("seo_description"), createdAt: created(), updatedAt: updated(),
});
export const products = pgTable("products", {
  id: uuid("id").defaultRandom().primaryKey(), name: varchar("name", { length: 240 }).notNull(), slug: varchar("slug", { length: 260 }).notNull().unique(),
  description: text("description"), price: numeric("price", { precision: 12, scale: 2 }).notNull(), compareAtPrice: numeric("compare_at_price", { precision: 12, scale: 2 }),
  sku: varchar("sku", { length: 100 }).notNull().unique(), model: varchar("model", { length: 120 }), countryOfOrigin: varchar("country_of_origin", { length: 100 }), status: productStatusEnum("status").notNull().default("draft"),
  fabric: text("fabric"), fit: text("fit"), care: text("care"), measurements: jsonb("measurements").$type<Record<string,string>>().default({}),
  featured: boolean("featured").notNull().default(false), isNew: boolean("is_new").notNull().default(false), tags: jsonb("tags").$type<string[]>().default([]),
  seoTitle: text("seo_title"), seoDescription: text("seo_description"), deletedAt: timestamp("deleted_at", { withTimezone: true }),
  createdAt: created(), updatedAt: updated(),
}, (t) => [index("products_status_idx").on(t.status), index("products_published_idx").on(t.status, t.createdAt), check("products_price_nonnegative", sql`${t.price} >= 0`)]);
export const productImages = pgTable("product_images", {
  id: uuid("id").defaultRandom().primaryKey(), productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  url: text("url").notNull(), alt: text("alt").notNull().default(""), sortOrder: integer("sort_order").notNull().default(0), primary: boolean("is_primary").notNull().default(false),
  width: integer("width"), height: integer("height"), storageKey: text("storage_key"), createdAt: created(),
}, (t) => [index("product_images_product_idx").on(t.productId, t.sortOrder)]);
export const mediaAssets = pgTable("media_assets", {
  id: uuid("id").defaultRandom().primaryKey(), section: varchar("section", { length: 20 }).notNull(),
  mimeType: varchar("mime_type", { length: 100 }).notNull(), fileName: varchar("file_name", { length: 255 }).notNull(),
  sizeBytes: integer("size_bytes").notNull(), sha256: varchar("sha256", { length: 64 }).notNull().unique(), data: bytea("data").notNull(),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }), createdAt: created(),
}, (t) => [index("media_assets_created_idx").on(t.createdAt), check("media_assets_section_check", sql`${t.section} in ('products', 'categories', 'homepage')`), check("media_assets_size_check", sql`${t.sizeBytes} > 0`)]);
export const carts = pgTable("carts", {
  id: uuid("id").defaultRandom().primaryKey(), tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  checkoutKey: uuid("checkout_key").notNull().defaultRandom(), expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: created(), updatedAt: updated(),
}, (t) => [index("carts_expiry_idx").on(t.expiresAt)]);
export const cartItems = pgTable("cart_items", {
  id: uuid("id").defaultRandom().primaryKey(), cartId: uuid("cart_id").notNull().references(() => carts.id, { onDelete: "cascade" }),
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  variantId: uuid("variant_id").notNull().references(() => productVariants.id, { onDelete: "cascade" }),
  quantity: integer("quantity").notNull(), createdAt: created(), updatedAt: updated(),
}, (t) => [uniqueIndex("cart_items_cart_variant_unique").on(t.cartId, t.variantId), index("cart_items_product_idx").on(t.productId), check("cart_items_quantity_check", sql`${t.quantity} between 1 and 10`)]);
export const productCategories = pgTable("product_categories", {
  productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }), categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete: "cascade" }),
}, (t) => [uniqueIndex("product_categories_pk").on(t.productId, t.categoryId)]);
export const productVariants = pgTable("product_variants", {
  id: uuid("id").defaultRandom().primaryKey(), productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  sku: varchar("sku", { length: 100 }).notNull().unique(), size: varchar("size", { length: 64 }), colour: varchar("colour", { length: 80 }), colourHex: varchar("colour_hex", { length: 7 }),
  price: numeric("price", { precision: 12, scale: 2 }), imageUrl: text("image_url"), active: boolean("active").notNull().default(true), createdAt: created(), updatedAt: updated(),
}, (t) => [index("variants_product_idx").on(t.productId)]);
export const productSizes = pgTable("product_sizes", {
  id: uuid("id").defaultRandom().primaryKey(), productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }), label: varchar("label", { length: 64 }).notNull(), sortOrder: integer("sort_order").notNull().default(0),
}, (t) => [uniqueIndex("product_sizes_product_label_unique").on(t.productId, t.label)]);
export const productColours = pgTable("product_colours", {
  id: uuid("id").defaultRandom().primaryKey(), productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }), name: varchar("name", { length: 80 }).notNull(), hex: varchar("hex", { length: 7 }),
}, (t) => [uniqueIndex("product_colours_product_name_unique").on(t.productId, t.name)]);
export const inventory = pgTable("inventory", {
  id: uuid("id").defaultRandom().primaryKey(), variantId: uuid("variant_id").notNull().unique().references(() => productVariants.id, { onDelete: "cascade" }),
  available: integer("available").notNull().default(0), lowStockThreshold: integer("low_stock_threshold").notNull().default(3), updatedAt: updated(),
}, (t) => [check("inventory_available_nonnegative", sql`${t.available} >= 0`), check("inventory_threshold_nonnegative", sql`${t.lowStockThreshold} >= 0`)]);
export const inventoryMovements = pgTable("inventory_movements", {
  id: uuid("id").defaultRandom().primaryKey(), variantId: uuid("variant_id").notNull().references(() => productVariants.id), delta: integer("delta").notNull(), reason: varchar("reason", { length: 200 }).notNull(), actorId: uuid("actor_id").references(() => users.id), createdAt: created(),
}, (t) => [index("inventory_movements_variant_idx").on(t.variantId, t.createdAt)]);
export const customers = pgTable("customers", {
  id: uuid("id").defaultRandom().primaryKey(), name: varchar("name", { length: 160 }).notNull(), phone: varchar("phone", { length: 32 }).notNull(), email: varchar("email", { length: 320 }),
  address: text("address"), district: varchar("district", { length: 100 }), area: varchar("area", { length: 100 }), notes: text("notes"), createdAt: created(), updatedAt: updated(),
}, (t) => [index("customers_phone_idx").on(t.phone)]);
export const orders = pgTable("orders", {
  id: uuid("id").defaultRandom().primaryKey(), reference: varchar("reference", { length: 40 }).notNull().unique(), customerId: uuid("customer_id").notNull().references(() => customers.id), cartId: uuid("cart_id").references(() => carts.id, { onDelete: "set null" }),
  status: orderStatusEnum("status").notNull().default("pending_whatsapp"), paymentStatus: paymentStatusEnum("payment_status").notNull().default("unpaid"),
  subtotal: numeric("subtotal", { precision: 12, scale: 2 }).notNull(), discount: numeric("discount", { precision: 12, scale: 2 }).notNull().default("0"), delivery: numeric("delivery", { precision: 12, scale: 2 }).notNull().default("0"), total: numeric("total", { precision: 12, scale: 2 }).notNull(), couponCode: varchar("coupon_code", { length: 48 }), idempotencyKey: varchar("idempotency_key", { length: 64 }).unique(),
  notes: text("notes"), internalNotes: text("internal_notes"), stockDeducted: boolean("stock_deducted").notNull().default(false), stockRestored: boolean("stock_restored").notNull().default(false), termsAcknowledgedAt: timestamp("terms_acknowledged_at", { withTimezone: true }), confirmedAt: timestamp("confirmed_at", { withTimezone: true }), createdAt: created(), updatedAt: updated(),
}, (t) => [index("orders_status_idx").on(t.status), index("orders_created_idx").on(t.createdAt), index("orders_customer_idx").on(t.customerId), check("orders_total_nonnegative", sql`${t.total} >= 0`)]);
export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(), orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }), productId: uuid("product_id").references(() => products.id, { onDelete: "set null" }), variantId: uuid("variant_id").references(() => productVariants.id, { onDelete: "set null" }),
  productName: text("product_name").notNull(), sku: varchar("sku", { length: 100 }).notNull(), size: varchar("size", { length: 64 }), colour: varchar("colour", { length: 80 }), quantity: integer("quantity").notNull(), unitPrice: numeric("unit_price", { precision: 12, scale: 2 }).notNull(), lineTotal: numeric("line_total", { precision: 12, scale: 2 }).notNull(), imageUrl: text("image_url"),
}, (t) => [index("order_items_order_idx").on(t.orderId), check("order_items_quantity_positive", sql`${t.quantity} > 0`)]);
export const orderStatusHistory = pgTable("order_status_history", {
  id: uuid("id").defaultRandom().primaryKey(), orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }), fromStatus: text("from_status"), toStatus: text("to_status").notNull(), actorId: uuid("actor_id").references(() => users.id), note: text("note"), createdAt: created(),
});
export const payments = pgTable("payments", {
  id: uuid("id").defaultRandom().primaryKey(), orderId: uuid("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }), status: paymentStatusEnum("status").notNull().default("unpaid"), amount: numeric("amount", { precision: 12, scale: 2 }).notNull(), method: text("method"), reference: text("reference"), verifiedBy: uuid("verified_by").references(() => users.id), verifiedAt: timestamp("verified_at", { withTimezone: true }), createdAt: created(),
});
export const coupons = pgTable("coupons", {
  id: uuid("id").defaultRandom().primaryKey(), code: varchar("code", { length: 48 }).notNull().unique(), kind: varchar("kind", { length: 12 }).notNull(), amount: numeric("amount", { precision: 12, scale: 2 }).notNull(), minimumOrder: numeric("minimum_order", { precision: 12, scale: 2 }), usageLimit: integer("usage_limit"), usedCount: integer("used_count").notNull().default(0), startsAt: timestamp("starts_at", { withTimezone: true }), expiresAt: timestamp("expires_at", { withTimezone: true }), active: boolean("active").notNull().default(true), createdAt: created(),
});
export const couponRedemptions = pgTable("coupon_redemptions", { id: uuid("id").defaultRandom().primaryKey(), couponId: uuid("coupon_id").notNull().references(() => coupons.id), orderId: uuid("order_id").notNull().references(() => orders.id), customerId: uuid("customer_id").references(() => customers.id), createdAt: created() }, (t) => [uniqueIndex("coupon_redemptions_coupon_order_unique").on(t.couponId,t.orderId)]);
export const couponProducts = pgTable("coupon_products", { couponId: uuid("coupon_id").notNull().references(() => coupons.id, { onDelete:"cascade" }), productId: uuid("product_id").notNull().references(() => products.id, { onDelete:"cascade" }) }, (t) => [uniqueIndex("coupon_products_pk").on(t.couponId,t.productId)]);
export const couponCategories = pgTable("coupon_categories", { couponId: uuid("coupon_id").notNull().references(() => coupons.id, { onDelete:"cascade" }), categoryId: uuid("category_id").notNull().references(() => categories.id, { onDelete:"cascade" }) }, (t) => [uniqueIndex("coupon_categories_pk").on(t.couponId,t.categoryId)]);
export const collections = pgTable("collections", { id: uuid("id").defaultRandom().primaryKey(), name: varchar("name", { length: 160 }).notNull(), slug: varchar("slug", { length: 180 }).notNull().unique(), description: text("description"), imageUrl: text("image_url"), active: boolean("active").notNull().default(true), sortOrder: integer("sort_order").notNull().default(0), createdAt: created(), updatedAt: updated() });
export const collectionProducts = pgTable("collection_products", { collectionId: uuid("collection_id").notNull().references(() => collections.id, { onDelete: "cascade" }), productId: uuid("product_id").notNull().references(() => products.id, { onDelete: "cascade" }), sortOrder: integer("sort_order").notNull().default(0) }, (t) => [uniqueIndex("collection_products_pk").on(t.collectionId, t.productId)]);
export const banners = pgTable("banners", { id: uuid("id").defaultRandom().primaryKey(), title: text("title").notNull(), body: text("body"), imageUrl: text("image_url"), href: text("href"), active: boolean("active").notNull().default(true), sortOrder: integer("sort_order").notNull().default(0), createdAt: created(), updatedAt: updated() });
export const homepageSections = pgTable("homepage_sections", { id: uuid("id").defaultRandom().primaryKey(), key: varchar("key", { length: 80 }).notNull().unique(), type: varchar("type", { length: 60 }).notNull(), content: jsonb("content").$type<Record<string, unknown>>().notNull().default({}), active: boolean("active").notNull().default(true), sortOrder: integer("sort_order").notNull().default(0), updatedAt: updated() });
export const pages = pgTable("pages", { id: uuid("id").defaultRandom().primaryKey(), slug: varchar("slug", { length: 140 }).notNull().unique(), title: varchar("title", { length: 220 }).notNull(), content: text("content").notNull().default(""), contentBn: text("content_bn"), published: boolean("published").notNull().default(false), seoTitle: text("seo_title"), seoDescription: text("seo_description"), updatedAt: updated() });
export const websiteSettings = pgTable("website_settings", { key: varchar("key", { length: 100 }).primaryKey(), value: jsonb("value").$type<unknown>().notNull(), updatedBy: uuid("updated_by").references(() => users.id), updatedAt: updated() });
export const adminActivityLogs = pgTable("admin_activity_logs", { id: uuid("id").defaultRandom().primaryKey(), actorId: uuid("actor_id").references(() => users.id, { onDelete: "set null" }), action: varchar("action", { length: 120 }).notNull(), recordType: varchar("record_type", { length: 80 }), recordId: text("record_id"), metadata: jsonb("metadata").$type<Record<string, unknown>>().default({}), ip: text("ip"), createdAt: created() }, (t) => [index("activity_created_idx").on(t.createdAt)]);
