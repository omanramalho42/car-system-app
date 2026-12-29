import { relations, sql } from "drizzle-orm"
import {
  bigint,
  boolean,
  check,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core"
import type { QuoteContent } from "@/lib/quotes/types"
import type { OpeningHours } from "@/lib/shops/opening-hours"
import { defaultTheme, type ShopTheme } from "../shops/theme"

const createdAt = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow()
const updatedAt = () =>
  timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date())

/* Contas: tabelas exigidas pelo Better Auth. */

export const user = pgTable("user", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  emailVerified: boolean("email_verified").notNull().default(false),
  image: text("image"),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const session = pgTable(
  "session",
  {
    id: text("id").primaryKey(),
    token: text("token").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    ipAddress: text("ip_address"),
    userAgent: text("user_agent"),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("session_user_idx").on(t.userId)]
)

export const account = pgTable(
  "account",
  {
    id: text("id").primaryKey(),
    accountId: text("account_id").notNull(),
    providerId: text("provider_id").notNull(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    accessToken: text("access_token"),
    refreshToken: text("refresh_token"),
    idToken: text("id_token"),
    accessTokenExpiresAt: timestamp("access_token_expires_at", { withTimezone: true }),
    refreshTokenExpiresAt: timestamp("refresh_token_expires_at", { withTimezone: true }),
    scope: text("scope"),
    password: text("password"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("account_user_idx").on(t.userId)]
)

export const verification = pgTable("verification", {
  id: text("id").primaryKey(),
  identifier: text("identifier").notNull(),
  value: text("value").notNull(),
  expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  createdAt: createdAt(),
  updatedAt: updatedAt(),
})

export const rateLimit = pgTable("rate_limit", {
  id: text("id").primaryKey(),
  key: text("key").notNull().unique(),
  count: integer("count").notNull(),
  lastRequest: bigint("last_request", { mode: "number" }).notNull(),
})

/* Lojas */

export const shopRole = pgEnum("shop_role", ["owner", "operator"])
export const catalogKind = pgEnum("catalog_kind", ["service", "product"])
export const priceType = pgEnum("price_type", ["fixed", "from", "quote"])
export const mediaKind = pgEnum("media_kind", ["image", "video"])

export const shops = pgTable(
  "shops",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    slug: text("slug").notNull().unique(),
    /** 14 caracteres sem pontuação. Desde julho de 2026 pode conter letras. */
    cnpj: text("cnpj").notNull().unique(),
    legalName: text("legal_name").notNull(),
    cnae: text("cnae"),
    cnaeDescription: text("cnae_description"),
    cnpjCheckedAt: timestamp("cnpj_checked_at", { withTimezone: true }).notNull(),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    phone: text("phone").notNull(),
    whatsapp: text("whatsapp"),
    zip: text("zip").notNull(),
    street: text("street").notNull(),
    number: text("number").notNull(),
    complement: text("complement"),
    district: text("district").notNull(),
    city: text("city").notNull(),
    state: text("state").notNull(),
    lat: doublePrecision("lat").notNull(),
    lng: doublePrecision("lng").notNull(),
    openingHours: jsonb("opening_hours").$type<OpeningHours>().notNull(),
    theme: jsonb("theme").$type<ShopTheme>().notNull().default(defaultTheme),
    published: boolean("published").notNull().default(false),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("shops_location_idx").on(t.lat, t.lng).where(sql`${t.published}`),
    check("shops_lat_check", sql`${t.lat} between -90 and 90`),
    check("shops_lng_check", sql`${t.lng} between -180 and 180`),
  ]
)

/** O acesso à loja sempre passa por aqui, para que operadores entrem sem mudar as regras. */
export const shopMembers = pgTable(
  "shop_members",
  {
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    role: shopRole("role").notNull(),
    /** O que o operador sabe fazer, com os mesmos ids das especialidades da loja. */
    specialties: text("specialties").array().notNull().default([]),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.userId] }), index("shop_members_user_idx").on(t.userId)]
)

export const shopSpecialties = pgTable(
  "shop_specialties",
  {
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    specialty: text("specialty").notNull(),
  },
  (t) => [primaryKey({ columns: [t.shopId, t.specialty] }), index("shop_specialties_specialty_idx").on(t.specialty)]
)

export const catalogItems = pgTable(
  "catalog_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    kind: catalogKind("kind").notNull(),
    specialty: text("specialty").notNull(),
    /** Tipo padronizado, para comparar o mesmo serviço entre lojas. Nulo em produtos e em "outro serviço". */
    serviceType: text("service_type"),
    name: text("name").notNull(),
    description: text("description").notNull(),
    priceType: priceType("price_type").notNull(),
    /** Em centavos. Nulo somente quando o preço é sob orçamento. */
    priceCents: integer("price_cents"),
    /** O valor tabelado pode mudar conforme o veículo e a gravidade do problema. */
    priceVaries: boolean("price_varies").notNull().default(false),
    durationMinutes: integer("duration_minutes"),
    warrantyDays: integer("warranty_days"),
    active: boolean("active").notNull().default(true),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("catalog_items_shop_idx").on(t.shopId),
    index("catalog_items_service_type_idx").on(t.serviceType),
    check("catalog_items_price_check", sql`(${t.priceType} = 'quote') = (${t.priceCents} is null)`),
  ]
)

export const catalogMedia = pgTable(
  "catalog_media",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    itemId: uuid("item_id")
      .notNull()
      .references(() => catalogItems.id, { onDelete: "cascade" }),
    kind: mediaKind("kind").notNull(),
    url: text("url").notNull(),
    position: integer("position").notNull(),
  },
  (t) => [uniqueIndex("catalog_media_position_idx").on(t.itemId, t.position)]
)

/* Operação da empresa */

export const inviteKind = pgEnum("invite_kind", ["operator", "customer"])
export const vehicleOwnership = pgEnum("vehicle_ownership", ["shop", "customer"])
export const measurementItem = pgEnum("measurement_item", ["battery", "tires", "brakes", "oil"])
export const taskStatus = pgEnum("task_status", ["todo", "doing", "done"])

/** Veículos da própria empresa ou de clientes. O dono do carro só vê o seu depois de aceitar o convite. */
export const shopVehicles = pgTable(
  "shop_vehicles",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    ownership: vehicleOwnership("ownership").notNull(),
    make: text("make").notNull(),
    model: text("model").notNull(),
    year: integer("year").notNull(),
    plate: text("plate"),
    mileage: integer("mileage"),
    /** Anotações internas da empresa, que o cliente não vê. */
    notes: text("notes").notNull().default(""),
    customerName: text("customer_name"),
    customerPhone: text("customer_phone"),
    customerUserId: text("customer_user_id").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    uniqueIndex("shop_vehicles_plate_idx").on(t.shopId, t.plate),
    index("shop_vehicles_customer_idx").on(t.customerUserId),
  ]
)

export const vehicleMeasurements = pgTable(
  "vehicle_measurements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    vehicleId: uuid("vehicle_id")
      .notNull()
      .references(() => shopVehicles.id, { onDelete: "cascade" }),
    item: measurementItem("item").notNull(),
    percent: integer("percent").notNull(),
    measuredOn: date("measured_on").notNull(),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("vehicle_measurements_vehicle_idx").on(t.vehicleId, t.measuredOn),
    check("vehicle_measurements_percent_check", sql`${t.percent} between 0 and 100`),
  ]
)

/** Trabalho delegado a alguém da equipe. */
export const shopTasks = pgTable(
  "shop_tasks",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    vehicleId: uuid("vehicle_id").references(() => shopVehicles.id, { onDelete: "set null" }),
    assigneeId: text("assignee_id").references(() => user.id, { onDelete: "set null" }),
    title: text("title").notNull(),
    description: text("description").notNull().default(""),
    status: taskStatus("status").notNull().default("todo"),
    dueOn: date("due_on"),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("shop_tasks_shop_idx").on(t.shopId, t.status), index("shop_tasks_assignee_idx").on(t.assigneeId)]
)

export const shopEquipment = pgTable(
  "shop_equipment",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    brand: text("brand"),
    serial: text("serial"),
    nextMaintenanceOn: date("next_maintenance_on"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("shop_equipment_shop_idx").on(t.shopId)]
)

/** Histórico do equipamento: a saúde atual é a do registro mais recente que a informou. */
export const equipmentLogs = pgTable(
  "equipment_logs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    equipmentId: uuid("equipment_id")
      .notNull()
      .references(() => shopEquipment.id, { onDelete: "cascade" }),
    health: integer("health"),
    note: text("note").notNull().default(""),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: createdAt(),
  },
  (t) => [
    index("equipment_logs_equipment_idx").on(t.equipmentId, t.createdAt),
    check("equipment_logs_health_check", sql`${t.health} between 0 and 100`),
  ]
)

/** Links de uso único para entrar na equipe ou receber um veículo na própria conta. */
export const shopInvites = pgTable(
  "shop_invites",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    kind: inviteKind("kind").notNull(),
    vehicleId: uuid("vehicle_id").references(() => shopVehicles.id, { onDelete: "cascade" }),
    specialties: text("specialties").array().notNull().default([]),
    /** SHA-256 do código do link: quem ler o banco não consegue usar os convites. */
    tokenHash: text("token_hash").notNull().unique(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    usedAt: timestamp("used_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [check("shop_invites_vehicle_check", sql`(${t.kind} = 'customer') = (${t.vehicleId} is not null)`)]
)

export const shopsRelations = relations(shops, ({ many }) => ({
  specialties: many(shopSpecialties),
  members: many(shopMembers),
  items: many(catalogItems),
}))

export const shopMembersRelations = relations(shopMembers, ({ one }) => ({
  shop: one(shops, { fields: [shopMembers.shopId], references: [shops.id] }),
  user: one(user, { fields: [shopMembers.userId], references: [user.id] }),
}))

export const shopSpecialtiesRelations = relations(shopSpecialties, ({ one }) => ({
  shop: one(shops, { fields: [shopSpecialties.shopId], references: [shops.id] }),
}))

export const catalogItemsRelations = relations(catalogItems, ({ one, many }) => ({
  shop: one(shops, { fields: [catalogItems.shopId], references: [shops.id] }),
  media: many(catalogMedia),
}))

export const catalogMediaRelations = relations(catalogMedia, ({ one }) => ({
  item: one(catalogItems, { fields: [catalogMedia.itemId], references: [catalogItems.id] }),
}))

export const shopVehiclesRelations = relations(shopVehicles, ({ one, many }) => ({
  shop: one(shops, { fields: [shopVehicles.shopId], references: [shops.id] }),
  customer: one(user, { fields: [shopVehicles.customerUserId], references: [user.id] }),
  measurements: many(vehicleMeasurements),
  tasks: many(shopTasks),
}))

export const vehicleMeasurementsRelations = relations(vehicleMeasurements, ({ one }) => ({
  vehicle: one(shopVehicles, { fields: [vehicleMeasurements.vehicleId], references: [shopVehicles.id] }),
}))

export const shopTasksRelations = relations(shopTasks, ({ one }) => ({
  vehicle: one(shopVehicles, { fields: [shopTasks.vehicleId], references: [shopVehicles.id] }),
  assignee: one(user, { fields: [shopTasks.assigneeId], references: [user.id] }),
}))

export const shopEquipmentRelations = relations(shopEquipment, ({ many }) => ({
  logs: many(equipmentLogs),
}))

export const equipmentLogsRelations = relations(equipmentLogs, ({ one }) => ({
  equipment: one(shopEquipment, { fields: [equipmentLogs.equipmentId], references: [shopEquipment.id] }),
  author: one(user, { fields: [equipmentLogs.createdBy], references: [user.id] }),
}))

/* Orçamentos */

export const quoteStatus = pgEnum("quote_status", ["requested", "sent", "approved", "declined", "cancelled"])
export const quoteItemKind = pgEnum("quote_item_kind", ["service", "part"])
export const partSupplier = pgEnum("part_supplier", ["shop", "customer"])

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    customerId: text("customer_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    status: quoteStatus("status").notNull().default("requested"),
    /** Cópia do veículo no momento do pedido: os veículos do cliente ainda ficam só no navegador dele. */
    vehicleMake: text("vehicle_make").notNull(),
    vehicleModel: text("vehicle_model").notNull(),
    vehicleYear: integer("vehicle_year").notNull(),
    vehiclePlate: text("vehicle_plate"),
    vehicleMileage: integer("vehicle_mileage"),
    customerPhone: text("customer_phone"),
    problem: text("problem").notNull(),
    /** Daqui para baixo é a resposta da oficina, que o cliente só vê depois do envio. */
    title: text("title").notNull().default(""),
    plan: text("plan").notNull().default(""),
    executionDays: integer("execution_days"),
    warrantyDays: integer("warranty_days"),
    validUntil: date("valid_until", { mode: "string" }),
    /** Também identifica a versão que o cliente leu, para ele não aprovar outra sem ver. */
    sentAt: timestamp("sent_at", { withTimezone: true }),
    answeredAt: timestamp("answered_at", { withTimezone: true }),
    declineReason: text("decline_reason"),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [index("quotes_shop_idx").on(t.shopId, t.status), index("quotes_customer_idx").on(t.customerId)]
)

export const quoteItems = pgTable(
  "quote_items",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    quoteId: uuid("quote_id")
      .notNull()
      .references(() => quotes.id, { onDelete: "cascade" }),
    position: integer("position").notNull(),
    kind: quoteItemKind("kind").notNull(),
    /** Tipo padronizado de lib/shops/specialties.ts. Nulo em peças e em serviços fora da lista. */
    serviceType: text("service_type"),
    name: text("name").notNull(),
    description: text("description").notNull().default(""),
    brand: text("brand"),
    partCode: text("part_code"),
    quantity: integer("quantity").notNull().default(1),
    /** Em centavos. Nulo em rascunhos e em peças que o cliente compra sem estimativa. */
    unitPriceCents: integer("unit_price_cents"),
    suppliedBy: partSupplier("supplied_by").notNull().default("shop"),
  },
  (t) => [
    uniqueIndex("quote_items_position_idx").on(t.quoteId, t.position),
    check("quote_items_quantity_check", sql`${t.quantity} > 0`),
    check("quote_items_price_check", sql`${t.unitPriceCents} >= 0`),
  ]
)

/** Modelos da oficina. O conteúdo é sempre lido e gravado inteiro, por isso fica em JSON. */
export const quoteTemplates = pgTable(
  "quote_templates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    content: jsonb("content").$type<QuoteContent>().notNull(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [uniqueIndex("quote_templates_name_idx").on(t.shopId, t.name)]
)

export const quotesRelations = relations(quotes, ({ one, many }) => ({
  shop: one(shops, { fields: [quotes.shopId], references: [shops.id] }),
  customer: one(user, { fields: [quotes.customerId], references: [user.id] }),
  items: many(quoteItems),
}))

export const quoteItemsRelations = relations(quoteItems, ({ one }) => ({
  quote: one(quotes, { fields: [quoteItems.quoteId], references: [quotes.id] }),
}))

/* Avaliações: só avalia uma loja quem fez um serviço nela. */

/** Serviço concluído. É o que dá direito a uma avaliação, venha de um orçamento ou de um registro da loja. */
export const serviceVisits = pgTable(
  "service_visits",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    /** Nulo até o cliente abrir o link enviado pela loja e avaliar com a conta dele. */
    customerId: text("customer_id").references(() => user.id, { onDelete: "set null" }),
    /** Segredo do link /avaliar/<token>. Quem tem o link e entra primeiro fica com a visita. */
    claimToken: uuid("claim_token").notNull().unique().defaultRandom(),
    /** Orçamento aprovado que virou este serviço. Nulo quando a loja registrou o serviço direto no painel. */
    quoteId: uuid("quote_id")
      .unique()
      .references(() => quotes.id, { onDelete: "set null" }),
    /** Nulos quando o serviço não é de um tipo padronizado. */
    specialty: text("specialty"),
    serviceType: text("service_type"),
    title: text("title").notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }).notNull().defaultNow(),
    createdAt: createdAt(),
  },
  (t) => [
    index("service_visits_shop_idx").on(t.shopId, t.createdAt),
    index("service_visits_customer_idx").on(t.customerId),
  ]
)

export const shopReviews = pgTable(
  "shop_reviews",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    visitId: uuid("visit_id")
      .notNull()
      .unique()
      .references(() => serviceVisits.id, { onDelete: "cascade" }),
    /** Repetida da visita para calcular a nota sem outra junção. */
    shopId: uuid("shop_id")
      .notNull()
      .references(() => shops.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    rating: integer("rating").notNull(),
    body: text("body").notNull(),
    /** O valor final foi o combinado? Nulo quando a pessoa prefere não dizer. */
    priceAsAgreed: boolean("price_as_agreed"),
    /** Idioma do app de quem escreveu, para uma tradução futura. */
    locale: text("locale").notNull(),
    reply: text("reply"),
    repliedAt: timestamp("replied_at", { withTimezone: true }),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: createdAt(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("shop_reviews_shop_idx").on(t.shopId, t.createdAt),
    check("shop_reviews_rating_check", sql`${t.rating} between 1 and 5`),
  ]
)

/* Comunidade */

export const communityPosts = pgTable(
  "community_posts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    /** Um id de lib/community/topics.ts. */
    topic: text("topic").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    makeName: text("make_name"),
    modelName: text("model_name"),
    year: integer("year"),
    mileageKm: integer("mileage_km"),
    shopId: uuid("shop_id").references(() => shops.id, { onDelete: "set null" }),
    locale: text("locale").notNull(),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: createdAt(),
    editedAt: timestamp("edited_at", { withTimezone: true }),
  },
  (t) => [index("community_posts_created_idx").on(t.createdAt), index("community_posts_author_idx").on(t.authorId)]
)

export const communityComments = pgTable(
  "community_comments",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    postId: uuid("post_id")
      .notNull()
      .references(() => communityPosts.id, { onDelete: "cascade" }),
    authorId: text("author_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    body: text("body").notNull(),
    locale: text("locale").notNull(),
    hiddenAt: timestamp("hidden_at", { withTimezone: true }),
    createdAt: createdAt(),
  },
  (t) => [
    index("community_comments_post_idx").on(t.postId, t.createdAt),
    index("community_comments_author_idx").on(t.authorId),
  ]
)

/** "Aconteceu comigo também" nos problemas, "Útil" nos demais assuntos. */
export const communityReactions = pgTable(
  "community_reactions",
  {
    postId: uuid("post_id")
      .notNull()
      .references(() => communityPosts.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.postId, t.userId] })]
)

export const reportTarget = pgEnum("report_target", ["post", "comment", "review"])

export const contentReports = pgTable(
  "content_reports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    target: reportTarget("target").notNull(),
    targetId: uuid("target_id").notNull(),
    reporterId: text("reporter_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    reason: text("reason").notNull(),
    createdAt: createdAt(),
    resolvedAt: timestamp("resolved_at", { withTimezone: true }),
  },
  (t) => [uniqueIndex("content_reports_once_idx").on(t.target, t.targetId, t.reporterId)]
)

/** Quem pode esconder conteúdo denunciado. A inclusão é feita direto no banco. */
export const moderators = pgTable("moderators", {
  userId: text("user_id")
    .primaryKey()
    .references(() => user.id, { onDelete: "cascade" }),
  createdAt: createdAt(),
})
