# Chapter 2: Database Setup with NeonDB & Drizzle ORM

## 🎯 What We'll Build

In this chapter, we'll:

1. Set up a NeonDB serverless PostgreSQL database
2. Design a complete database schema for our social media app
3. Configure Drizzle ORM
4. Create and run migrations
5. Set up database utilities

## 🐘 Why NeonDB?

**NeonDB** is a serverless PostgreSQL database with amazing features:

- ✅ **Generous Free Tier**: 0.5 GB storage, 3 GB data transfer
- ✅ **Serverless**: Auto-scaling, pay only for what you use
- ✅ **Branching**: Create database branches like Git
- ✅ **Fast**: Separation of storage and compute
- ✅ **PostgreSQL**: Full PostgreSQL compatibility
- ✅ **No Cold Starts**: Unlike traditional serverless databases

## 🚀 Step 1: Create NeonDB Account

1. Go to [neon.tech](https://neon.tech)
2. Sign up with GitHub, Google, or email
3. Create a new project:
   - **Project name**: `social-app`
   - **Region**: Choose closest to your users
   - **PostgreSQL version**: 16 (latest)

4. Copy your connection string:

   ```
   postgresql://username:password@ep-xxx.region.aws.neon.tech/dbname?sslmode=require
   ```

5. Add to `.env.local`:
   ```env
   DATABASE_URL="postgresql://username:password@ep-xxx.region.aws.neon.tech/dbname?sslmode=require"
   ```

> [!IMPORTANT]
> Never commit `.env.local` to Git! It's already in `.gitignore`.

## 📊 Step 2: Design Database Schema

Create `lib/db/schema.ts`:

```typescript
import { relations } from "drizzle-orm";
import {
  pgTable,
  text,
  timestamp,
  uuid,
  varchar,
  boolean,
  integer,
  index,
  uniqueIndex,
  primaryKey,
} from "drizzle-orm/pg-core";

// ============================================
// USERS TABLE
// ============================================
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    email: varchar("email", { length: 255 }).notNull().unique(),
    username: varchar("username", { length: 50 }).notNull().unique(),
    name: varchar("name", { length: 100 }).notNull(),
    bio: text("bio"),
    avatar: text("avatar"),
    coverImage: text("cover_image"),
    passwordHash: text("password_hash"), // null for OAuth users
    emailVerified: boolean("email_verified").default(false),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: uniqueIndex("email_idx").on(table.email),
    usernameIdx: uniqueIndex("username_idx").on(table.username),
  }),
);

// ============================================
// SESSIONS TABLE (for Better-Auth)
// ============================================
export const sessions = pgTable("sessions", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expiresAt: timestamp("expires_at").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

// ============================================
// POSTS TABLE
// ============================================
export const posts = pgTable(
  "posts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    content: text("content").notNull(),
    images: text("images").array(), // Array of image URLs
    likesCount: integer("likes_count").default(0).notNull(),
    commentsCount: integer("comments_count").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("posts_user_id_idx").on(table.userId),
    createdAtIdx: index("posts_created_at_idx").on(table.createdAt),
  }),
);

// ============================================
// LIKES TABLE
// ============================================
export const likes = pgTable(
  "likes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userPostIdx: uniqueIndex("likes_user_post_idx").on(
      table.userId,
      table.postId,
    ),
    postIdIdx: index("likes_post_id_idx").on(table.postId),
  }),
);

// ============================================
// COMMENTS TABLE
// ============================================
export const comments = pgTable(
  "comments",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: uuid("post_id")
      .notNull()
      .references(() => posts.id, { onDelete: "cascade" }),
    parentId: uuid("parent_id"), // For nested replies
    content: text("content").notNull(),
    likesCount: integer("likes_count").default(0).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
    updatedAt: timestamp("updated_at").defaultNow().notNull(),
  },
  (table) => ({
    postIdIdx: index("comments_post_id_idx").on(table.postId),
    userIdIdx: index("comments_user_id_idx").on(table.userId),
    parentIdIdx: index("comments_parent_id_idx").on(table.parentId),
  }),
);

// ============================================
// COMMENT LIKES TABLE
// ============================================
export const commentLikes = pgTable(
  "comment_likes",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id")
      .notNull()
      .references(() => comments.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userCommentIdx: uniqueIndex("comment_likes_user_comment_idx").on(
      table.userId,
      table.commentId,
    ),
  }),
);

// ============================================
// FOLLOWS TABLE
// ============================================
export const follows = pgTable(
  "follows",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    followerId: uuid("follower_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    followingId: uuid("following_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    followerFollowingIdx: uniqueIndex("follows_follower_following_idx").on(
      table.followerId,
      table.followingId,
    ),
    followerIdx: index("follows_follower_idx").on(table.followerId),
    followingIdx: index("follows_following_idx").on(table.followingId),
  }),
);

// ============================================
// NOTIFICATIONS TABLE
// ============================================
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 50 }).notNull(), // 'like', 'comment', 'follow'
    actorId: uuid("actor_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    postId: uuid("post_id").references(() => posts.id, { onDelete: "cascade" }),
    commentId: uuid("comment_id").references(() => comments.id, {
      onDelete: "cascade",
    }),
    read: boolean("read").default(false).notNull(),
    createdAt: timestamp("created_at").defaultNow().notNull(),
  },
  (table) => ({
    userIdIdx: index("notifications_user_id_idx").on(table.userId),
    createdAtIdx: index("notifications_created_at_idx").on(table.createdAt),
  }),
);

// ============================================
// RELATIONS
// ============================================

export const usersRelations = relations(users, ({ many }) => ({
  posts: many(posts),
  likes: many(likes),
  comments: many(comments),
  followers: many(follows, { relationName: "following" }),
  following: many(follows, { relationName: "follower" }),
  notifications: many(notifications),
}));

export const postsRelations = relations(posts, ({ one, many }) => ({
  author: one(users, {
    fields: [posts.userId],
    references: [users.id],
  }),
  likes: many(likes),
  comments: many(comments),
}));

export const likesRelations = relations(likes, ({ one }) => ({
  user: one(users, {
    fields: [likes.userId],
    references: [users.id],
  }),
  post: one(posts, {
    fields: [likes.postId],
    references: [posts.id],
  }),
}));

export const commentsRelations = relations(comments, ({ one, many }) => ({
  author: one(users, {
    fields: [comments.userId],
    references: [users.id],
  }),
  post: one(posts, {
    fields: [comments.postId],
    references: [posts.id],
  }),
  parent: one(comments, {
    fields: [comments.parentId],
    references: [comments.id],
    relationName: "replies",
  }),
  replies: many(comments, { relationName: "replies" }),
  likes: many(commentLikes),
}));

export const followsRelations = relations(follows, ({ one }) => ({
  follower: one(users, {
    fields: [follows.followerId],
    references: [users.id],
    relationName: "follower",
  }),
  following: one(users, {
    fields: [follows.followingId],
    references: [users.id],
    relationName: "following",
  }),
}));

export const notificationsRelations = relations(notifications, ({ one }) => ({
  user: one(users, {
    fields: [notifications.userId],
    references: [users.id],
  }),
  actor: one(users, {
    fields: [notifications.actorId],
    references: [users.id],
  }),
  post: one(posts, {
    fields: [notifications.postId],
    references: [posts.id],
  }),
  comment: one(comments, {
    fields: [notifications.commentId],
    references: [comments.id],
  }),
}));
```

## 🔌 Step 3: Database Connection

Create `lib/db/index.ts`:

```typescript
import { drizzle } from "drizzle-orm/neon-http";
import { neon } from "@neondatabase/serverless";
import * as schema from "./schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL environment variable is not set");
}

const sql = neon(process.env.DATABASE_URL);
export const db = drizzle(sql, { schema });
```

## 🔄 Step 4: Generate and Run Migrations

```bash
# Generate migration files
npx drizzle-kit generate

# Push schema to database (for development)
npx drizzle-kit push

# Or apply migrations (for production)
npx drizzle-kit migrate
```

> [!TIP]
> **Development**: Use `drizzle-kit push` for quick iterations
> **Production**: Use `drizzle-kit migrate` for tracked migrations

## 🎨 Step 5: Drizzle Studio (Database GUI)

View and edit your database with Drizzle Studio:

```bash
npx drizzle-kit studio
```

This opens a web interface at `https://local.drizzle.studio` where you can:

- View all tables
- Browse data
- Run queries
- Edit records

## 📝 Step 6: Type Exports

Create `lib/db/types.ts`:

```typescript
import type { InferSelectModel, InferInsertModel } from "drizzle-orm";
import * as schema from "./schema";

// Select types (what you get from DB)
export type User = InferSelectModel<typeof schema.users>;
export type Post = InferSelectModel<typeof schema.posts>;
export type Comment = InferSelectModel<typeof schema.comments>;
export type Like = InferSelectModel<typeof schema.likes>;
export type Follow = InferSelectModel<typeof schema.follows>;
export type Notification = InferSelectModel<typeof schema.notifications>;

// Insert types (what you send to DB)
export type NewUser = InferInsertModel<typeof schema.users>;
export type NewPost = InferInsertModel<typeof schema.posts>;
export type NewComment = InferInsertModel<typeof schema.comments>;
export type NewLike = InferInsertModel<typeof schema.likes>;
export type NewFollow = InferInsertModel<typeof schema.follows>;
export type NewNotification = InferInsertModel<typeof schema.notifications>;

// Extended types with relations
export type PostWithAuthor = Post & {
  author: User;
  likes: Like[];
  comments: Comment[];
  isLiked?: boolean;
};

export type CommentWithAuthor = Comment & {
  author: User;
  replies?: CommentWithAuthor[];
  isLiked?: boolean;
};

export type UserWithStats = User & {
  followersCount: number;
  followingCount: number;
  postsCount: number;
  isFollowing?: boolean;
};
```

## ✅ Verification

Test your database connection:

Create `lib/db/test.ts`:

```typescript
import { db } from "./index";
import { users } from "./schema";

async function testConnection() {
  try {
    const result = await db.select().from(users).limit(1);
    console.log("✅ Database connection successful!");
    console.log("Users count:", result.length);
  } catch (error) {
    console.error("❌ Database connection failed:", error);
  }
}

testConnection();
```

Run it:

```bash
npx tsx lib/db/test.ts
```

## 🎯 Database Best Practices

1. **Indexes**: We added indexes on frequently queried columns
2. **Cascading Deletes**: When a user is deleted, their posts/likes/etc are auto-deleted
3. **Unique Constraints**: Prevent duplicate likes, follows, etc.
4. **Timestamps**: Track when records are created/updated
5. **UUIDs**: Better for distributed systems than auto-increment IDs

## 📚 What's Next?

In the next chapter, we'll implement authentication with Better-Auth!

---

**Continue to:** [Chapter 3: Authentication](./03-authentication.md)
