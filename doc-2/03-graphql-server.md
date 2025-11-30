# Chapter 3: GraphQL Server Setup with Pothos

## 🎯 Building Your GraphQL Server

We'll use **Pothos** to build a type-safe GraphQL server that integrates perfectly with Drizzle ORM.

## 📦 Step 1: Create Schema Builder

Create `lib/graphql/builder.ts`:

```typescript
import SchemaBuilder from "@pothos/core";
import RelayPlugin from "@pothos/plugin-relay";
import DrizzlePlugin from "@pothos/plugin-drizzle";
import { DateTimeResolver } from "graphql-scalars";
import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";

export const builder = new SchemaBuilder<{
  // Context type - available in all resolvers
  Context: {
    db: typeof db;
    userId: string | null;
    user: typeof schema.users.$inferSelect | null;
  };
  // Drizzle schema for automatic type inference
  DrizzleSchema: typeof schema;
  // Custom scalars
  Scalars: {
    DateTime: {
      Input: Date;
      Output: Date;
    };
  };
}>({
  plugins: [RelayPlugin, DrizzlePlugin],
  relayOptions: {
    clientMutationId: "omit",
    cursorType: "String",
  },
  drizzle: {
    client: db,
  },
});

// Add DateTime scalar
builder.addScalarType("DateTime", DateTimeResolver, {});

// Define base Query and Mutation types
builder.queryType({
  description: "Root query type",
});

builder.mutationType({
  description: "Root mutation type",
});
```

## 🔧 Step 2: Create GraphQL Context

Create `lib/graphql/context.ts`:

```typescript
import { db } from "@/lib/db";
import { users } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";

export type GraphQLContext = {
  db: typeof db;
  userId: string | null;
  user: typeof users.$inferSelect | null;
};

export async function createContext(): Promise<GraphQLContext> {
  // Get session from cookies (Better-Auth)
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("better-auth.session_token")?.value;

  if (!sessionToken) {
    return {
      db,
      userId: null,
      user: null,
    };
  }

  // Verify session and get user
  // This is a simplified version - adjust based on your auth setup
  try {
    // You'll implement this based on Better-Auth
    const session = await verifySession(sessionToken);

    if (!session) {
      return { db, userId: null, user: null };
    }

    const user = await db.query.users.findFirst({
      where: eq(users.id, session.userId),
    });

    return {
      db,
      userId: session.userId,
      user: user || null,
    };
  } catch (error) {
    return {
      db,
      userId: null,
      user: null,
    };
  }
}

// Helper to require authentication
export function requireAuth(context: GraphQLContext) {
  if (!context.userId || !context.user) {
    throw new Error("Authentication required");
  }
  return { userId: context.userId, user: context.user };
}
```

## 📝 Step 3: Define GraphQL Types

Create `lib/graphql/types/user.ts`:

```typescript
import { builder } from "../builder";
import { users, follows, posts } from "@/lib/db/schema";
import { eq, sql, and } from "drizzle-orm";

// User type
export const UserType = builder.drizzleObject("users", {
  name: "User",
  description: "A user in the social network",
  fields: (t) => ({
    // Basic fields
    id: t.exposeID("id"),
    username: t.exposeString("username"),
    name: t.exposeString("name"),
    email: t.exposeString("email", {
      // Only expose email to the user themselves
      nullable: true,
      resolve: (user, args, ctx) => {
        if (ctx.userId === user.id) return user.email;
        return null;
      },
    }),
    bio: t.exposeString("bio", { nullable: true }),
    avatar: t.exposeString("avatar", { nullable: true }),
    coverImage: t.exposeString("coverImage", { nullable: true }),
    createdAt: t.expose("createdAt", { type: "DateTime" }),

    // Relations
    posts: t.relation("posts", {
      args: {
        limit: t.arg.int({ defaultValue: 10 }),
        offset: t.arg.int({ defaultValue: 0 }),
      },
      query: (args) => ({
        limit: args.limit,
        offset: args.offset,
        orderBy: (posts, { desc }) => [desc(posts.createdAt)],
      }),
    }),

    // Computed fields
    followersCount: t.int({
      description: "Number of followers",
      resolve: async (user, args, ctx) => {
        const result = await ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(follows)
          .where(eq(follows.followingId, user.id));
        return result[0]?.count || 0;
      },
    }),

    followingCount: t.int({
      description: "Number of users being followed",
      resolve: async (user, args, ctx) => {
        const result = await ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(follows)
          .where(eq(follows.followerId, user.id));
        return result[0]?.count || 0;
      },
    }),

    postsCount: t.int({
      description: "Number of posts",
      resolve: async (user, args, ctx) => {
        const result = await ctx.db
          .select({ count: sql<number>`count(*)::int` })
          .from(posts)
          .where(eq(posts.userId, user.id));
        return result[0]?.count || 0;
      },
    }),

    isFollowing: t.boolean({
      description: "Whether the current user follows this user",
      resolve: async (user, args, ctx) => {
        if (!ctx.userId) return false;
        if (ctx.userId === user.id) return false;

        const follow = await ctx.db.query.follows.findFirst({
          where: and(
            eq(follows.followerId, ctx.userId),
            eq(follows.followingId, user.id),
          ),
        });

        return !!follow;
      },
    }),
  }),
});
```

Create `lib/graphql/types/post.ts`:

```typescript
import { builder } from "../builder";
import { posts, likes } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const PostType = builder.drizzleObject("posts", {
  name: "Post",
  description: "A post in the social network",
  fields: (t) => ({
    id: t.exposeID("id"),
    content: t.exposeString("content"),
    images: t.exposeStringList("images", { nullable: true }),
    likesCount: t.exposeInt("likesCount"),
    commentsCount: t.exposeInt("commentsCount"),
    createdAt: t.expose("createdAt", { type: "DateTime" }),
    updatedAt: t.expose("updatedAt", { type: "DateTime" }),

    // Relations
    author: t.relation("author"),

    likes: t.relation("likes", {
      args: {
        limit: t.arg.int({ defaultValue: 10 }),
      },
      query: (args) => ({
        limit: args.limit,
      }),
    }),

    comments: t.relation("comments", {
      args: {
        limit: t.arg.int({ defaultValue: 10 }),
      },
      query: (args) => ({
        limit: args.limit,
        orderBy: (comments, { desc }) => [desc(comments.createdAt)],
      }),
    }),

    // Computed fields
    isLiked: t.boolean({
      description: "Whether the current user has liked this post",
      resolve: async (post, args, ctx) => {
        if (!ctx.userId) return false;

        const like = await ctx.db.query.likes.findFirst({
          where: and(eq(likes.postId, post.id), eq(likes.userId, ctx.userId)),
        });

        return !!like;
      },
    }),

    canEdit: t.boolean({
      description: "Whether the current user can edit this post",
      resolve: (post, args, ctx) => {
        return ctx.userId === post.userId;
      },
    }),
  }),
});
```

Create `lib/graphql/types/comment.ts`:

```typescript
import { builder } from "../builder";
import { comments, commentLikes } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";

export const CommentType = builder.drizzleObject("comments", {
  name: "Comment",
  fields: (t) => ({
    id: t.exposeID("id"),
    content: t.exposeString("content"),
    likesCount: t.exposeInt("likesCount"),
    createdAt: t.expose("createdAt", { type: "DateTime" }),

    // Relations
    author: t.relation("author"),
    post: t.relation("post"),

    replies: t.relation("replies", {
      args: {
        limit: t.arg.int({ defaultValue: 5 }),
      },
      query: (args) => ({
        limit: args.limit,
      }),
    }),

    // Computed
    isLiked: t.boolean({
      resolve: async (comment, args, ctx) => {
        if (!ctx.userId) return false;

        const like = await ctx.db.query.commentLikes.findFirst({
          where: and(
            eq(commentLikes.commentId, comment.id),
            eq(commentLikes.userId, ctx.userId),
          ),
        });

        return !!like;
      },
    }),
  }),
});
```

## 🚀 Step 4: Create Apollo Server

Create `app/api/graphql/route.ts`:

```typescript
import { ApolloServer } from "@apollo/server";
import { startServerAndCreateNextHandler } from "@as-integrations/next";
import { schema } from "@/lib/graphql/schema";
import { createContext } from "@/lib/graphql/context";

const server = new ApolloServer({
  schema,
  introspection: process.env.NODE_ENV !== "production",
  formatError: (error) => {
    console.error("GraphQL Error:", error);
    return error;
  },
});

const handler = startServerAndCreateNextHandler(server, {
  context: createContext,
});

export { handler as GET, handler as POST };
```

## 📋 Step 5: Build Complete Schema

Create `lib/graphql/schema.ts`:

```typescript
import { builder } from "./builder";

// Import all types
import "./types/user";
import "./types/post";
import "./types/comment";

// Import all queries (we'll create these next)
import "./queries/users";
import "./queries/posts";

// Import all mutations (we'll create these next)
import "./mutations/posts";
import "./mutations/comments";
import "./mutations/users";

// Build and export schema
export const schema = builder.toSchema();
```

## ✅ Test Your GraphQL Server

Start your dev server:

```bash
npm run dev
```

Visit: `http://localhost:3000/api/graphql`

You should see the Apollo Server Sandbox!

Try this query:

```graphql
query {
  __schema {
    types {
      name
    }
  }
}
```

## 📚 What's Next?

In the next chapters, we'll:

1. Create queries (feed, user profile, search)
2. Create mutations (create post, like, follow)
3. Set up the client with TanStack Query

---

**Continue to:** [Chapter 4: Schema & Types Deep Dive](./04-schema-types.md)
