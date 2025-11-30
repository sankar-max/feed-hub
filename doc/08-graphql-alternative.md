# Chapter 8: GraphQL Alternative Implementation

## 🎯 Learning GraphQL with Your Social Media App

This chapter shows you how to implement the same social media app using **GraphQL** instead of Server Actions. This is a great way to learn GraphQL!

> [!NOTE]
> This is an **alternative** to the Server Actions approach. You can choose either:
>
> - **Server Actions** (Chapters 1-7) - Simpler, recommended for beginners
> - **GraphQL** (This chapter) - More complex, great for learning

## 🏗️ GraphQL Architecture

```
┌─────────────────────────────────────────────────────────┐
│                   Client (React)                         │
│  ┌────────────────────────────────────────────────────┐ │
│  │         Apollo Client / urql                       │ │
│  └────────────────┬───────────────────────────────────┘ │
└───────────────────┼─────────────────────────────────────┘
                    │ GraphQL Query/Mutation
                    ▼
┌─────────────────────────────────────────────────────────┐
│              GraphQL Server (Apollo/Pothos)              │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Schema → Resolvers → Database (Drizzle)          │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│                  NeonDB (PostgreSQL)                     │
└─────────────────────────────────────────────────────────┘
```

## 📦 Step 1: Install GraphQL Dependencies

```bash
# GraphQL Server (we'll use Pothos - type-safe GraphQL schema builder)
npm install graphql @pothos/core @pothos/plugin-relay @pothos/plugin-drizzle

# Apollo Server for Next.js
npm install @apollo/server @as-integrations/next

# Apollo Client (for React)
npm install @apollo/client

# Code generation (optional but recommended)
npm install -D @graphql-codegen/cli @graphql-codegen/typescript
npm install -D @graphql-codegen/typescript-operations
npm install -D @graphql-codegen/typescript-react-apollo
```

## 🎨 Step 2: Create GraphQL Schema with Pothos

Create `lib/graphql/builder.ts`:

```typescript
import SchemaBuilder from "@pothos/core";
import RelayPlugin from "@pothos/plugin-relay";
import DrizzlePlugin from "@pothos/plugin-drizzle";
import { db } from "@/lib/db";
import * as schema from "@/lib/db/schema";

export const builder = new SchemaBuilder<{
  Context: {
    db: typeof db;
    userId: string | null;
  };
  DrizzleSchema: typeof schema;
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

// Base types
builder.queryType({});
builder.mutationType({});
```

## 📝 Step 3: Define GraphQL Types

Create `lib/graphql/types/user.ts`:

```typescript
import { builder } from "../builder";
import { users } from "@/lib/db/schema";

export const UserType = builder.drizzleObject("users", {
  name: "User",
  fields: (t) => ({
    id: t.exposeID("id"),
    username: t.exposeString("username"),
    name: t.exposeString("name"),
    bio: t.exposeString("bio", { nullable: true }),
    avatar: t.exposeString("avatar", { nullable: true }),
    coverImage: t.exposeString("coverImage", { nullable: true }),
    createdAt: t.expose("createdAt", {
      type: "DateTime",
    }),

    // Relations
    posts: t.relation("posts"),
    followers: t.relation("followers"),
    following: t.relation("following"),

    // Computed fields
    followersCount: t.int({
      resolve: async (user, args, ctx) => {
        const result = await ctx.db
          .select({ count: sql`count(*)` })
          .from(follows)
          .where(eq(follows.followingId, user.id));
        return Number(result[0].count);
      },
    }),

    isFollowing: t.boolean({
      resolve: async (user, args, ctx) => {
        if (!ctx.userId) return false;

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
import { posts } from "@/lib/db/schema";

export const PostType = builder.drizzleObject("posts", {
  name: "Post",
  fields: (t) => ({
    id: t.exposeID("id"),
    content: t.exposeString("content"),
    images: t.exposeStringList("images", { nullable: true }),
    likesCount: t.exposeInt("likesCount"),
    commentsCount: t.exposeInt("commentsCount"),
    createdAt: t.expose("createdAt", { type: "DateTime" }),

    // Relations
    author: t.relation("author"),
    likes: t.relation("likes"),
    comments: t.relation("comments", {
      args: {
        limit: t.arg.int({ defaultValue: 10 }),
      },
      query: (args) => ({
        limit: args.limit,
      }),
    }),

    // Computed fields
    isLiked: t.boolean({
      resolve: async (post, args, ctx) => {
        if (!ctx.userId) return false;

        const like = await ctx.db.query.likes.findFirst({
          where: and(eq(likes.postId, post.id), eq(likes.userId, ctx.userId)),
        });

        return !!like;
      },
    }),
  }),
});
```

## 🔍 Step 4: Define Queries

Create `lib/graphql/queries/posts.ts`:

```typescript
import { builder } from "../builder";
import { posts } from "@/lib/db/schema";
import { desc, eq } from "drizzle-orm";

builder.queryFields((t) => ({
  // Get feed
  feed: t.field({
    type: [PostType],
    args: {
      limit: t.arg.int({ defaultValue: 10 }),
      offset: t.arg.int({ defaultValue: 0 }),
    },
    resolve: async (root, args, ctx) => {
      if (!ctx.userId) throw new Error("Unauthorized");

      return await ctx.db.query.posts.findMany({
        where: inArray(
          posts.userId,
          ctx.db
            .select({ userId: follows.followingId })
            .from(follows)
            .where(eq(follows.followerId, ctx.userId)),
        ),
        orderBy: [desc(posts.createdAt)],
        limit: args.limit,
        offset: args.offset,
      });
    },
  }),

  // Get single post
  post: t.field({
    type: PostType,
    nullable: true,
    args: {
      id: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      return await ctx.db.query.posts.findFirst({
        where: eq(posts.id, args.id),
      });
    },
  }),

  // Get user posts
  userPosts: t.field({
    type: [PostType],
    args: {
      username: t.arg.string({ required: true }),
      limit: t.arg.int({ defaultValue: 10 }),
    },
    resolve: async (root, args, ctx) => {
      const user = await ctx.db.query.users.findFirst({
        where: eq(users.username, args.username),
      });

      if (!user) return [];

      return await ctx.db.query.posts.findMany({
        where: eq(posts.userId, user.id),
        orderBy: [desc(posts.createdAt)],
        limit: args.limit,
      });
    },
  }),
}));
```

Create `lib/graphql/queries/users.ts`:

```typescript
import { builder } from "../builder";
import { users } from "@/lib/db/schema";

builder.queryFields((t) => ({
  me: t.field({
    type: UserType,
    nullable: true,
    resolve: async (root, args, ctx) => {
      if (!ctx.userId) return null;

      return await ctx.db.query.users.findFirst({
        where: eq(users.id, ctx.userId),
      });
    },
  }),

  user: t.field({
    type: UserType,
    nullable: true,
    args: {
      username: t.arg.string({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      return await ctx.db.query.users.findFirst({
        where: eq(users.username, args.username),
      });
    },
  }),

  searchUsers: t.field({
    type: [UserType],
    args: {
      query: t.arg.string({ required: true }),
      limit: t.arg.int({ defaultValue: 20 }),
    },
    resolve: async (root, args, ctx) => {
      return await ctx.db
        .select()
        .from(users)
        .where(
          sql`${users.searchVector} @@ plainto_tsquery('english', ${args.query})`,
        )
        .limit(args.limit);
    },
  }),
}));
```

## ✏️ Step 5: Define Mutations

Create `lib/graphql/mutations/posts.ts`:

```typescript
import { builder } from "../builder";
import { posts, likes } from "@/lib/db/schema";
import { createPostSchema } from "@/lib/validations/post";

builder.mutationFields((t) => ({
  createPost: t.field({
    type: PostType,
    args: {
      content: t.arg.string({ required: true }),
      images: t.arg.stringList(),
    },
    resolve: async (root, args, ctx) => {
      if (!ctx.userId) throw new Error("Unauthorized");

      // Validate
      const validated = createPostSchema.parse(args);

      const [post] = await ctx.db
        .insert(posts)
        .values({
          userId: ctx.userId,
          content: validated.content,
          images: validated.images || [],
        })
        .returning();

      return post;
    },
  }),

  toggleLike: t.field({
    type: "Boolean",
    args: {
      postId: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      if (!ctx.userId) throw new Error("Unauthorized");

      const existingLike = await ctx.db.query.likes.findFirst({
        where: and(eq(likes.postId, args.postId), eq(likes.userId, ctx.userId)),
      });

      if (existingLike) {
        // Unlike
        await ctx.db.delete(likes).where(eq(likes.id, existingLike.id));
        await ctx.db
          .update(posts)
          .set({ likesCount: sql`${posts.likesCount} - 1` })
          .where(eq(posts.id, args.postId));
        return false;
      } else {
        // Like
        await ctx.db.insert(likes).values({
          postId: args.postId,
          userId: ctx.userId,
        });
        await ctx.db
          .update(posts)
          .set({ likesCount: sql`${posts.likesCount} + 1` })
          .where(eq(posts.id, args.postId));
        return true;
      }
    },
  }),

  deletePost: t.field({
    type: "Boolean",
    args: {
      postId: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      if (!ctx.userId) throw new Error("Unauthorized");

      const post = await ctx.db.query.posts.findFirst({
        where: eq(posts.id, args.postId),
      });

      if (!post || post.userId !== ctx.userId) {
        throw new Error("Unauthorized");
      }

      await ctx.db.delete(posts).where(eq(posts.id, args.postId));
      return true;
    },
  }),
}));
```

## 🚀 Step 6: Create GraphQL Server

Create `lib/graphql/schema.ts`:

```typescript
import { builder } from "./builder";

// Import all types and resolvers
import "./types/user";
import "./types/post";
import "./types/comment";
import "./queries/posts";
import "./queries/users";
import "./mutations/posts";
import "./mutations/comments";
import "./mutations/users";

export const schema = builder.toSchema();
```

Create `app/api/graphql/route.ts`:

```typescript
import { ApolloServer } from "@apollo/server";
import { startServerAndCreateNextHandler } from "@as-integrations/next";
import { schema } from "@/lib/graphql/schema";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth/server";

const server = new ApolloServer({
  schema,
});

const handler = startServerAndCreateNextHandler(server, {
  context: async (req) => {
    const user = await getCurrentUser();

    return {
      db,
      userId: user?.id || null,
    };
  },
});

export { handler as GET, handler as POST };
```

## 💻 Step 7: Apollo Client Setup

Create `lib/graphql/client.ts`:

```typescript
import { ApolloClient, InMemoryCache, HttpLink } from "@apollo/client";

export const apolloClient = new ApolloClient({
  link: new HttpLink({
    uri: "/api/graphql",
    credentials: "same-origin",
  }),
  cache: new InMemoryCache(),
});
```

Update `app/providers.tsx`:

```typescript
"use client";

import { ApolloProvider } from "@apollo/client";
import { apolloClient } from "@/lib/graphql/client";

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ApolloProvider client={apolloClient}>
      {children}
    </ApolloProvider>
  );
}
```

## 📱 Step 8: Using GraphQL in Components

Create `components/posts/feed-graphql.tsx`:

```typescript
"use client";

import { useQuery, gql, useMutation } from "@apollo/client";
import { PostCard } from "./post-card";

const FEED_QUERY = gql`
  query Feed($limit: Int!, $offset: Int!) {
    feed(limit: $limit, offset: $offset) {
      id
      content
      images
      likesCount
      commentsCount
      createdAt
      isLiked
      author {
        id
        username
        name
        avatar
      }
      comments(limit: 3) {
        id
        content
        author {
          id
          username
          name
          avatar
        }
      }
    }
  }
`;

const TOGGLE_LIKE_MUTATION = gql`
  mutation ToggleLike($postId: ID!) {
    toggleLike(postId: $postId)
  }
`;

export function FeedGraphQL() {
  const { data, loading, error, fetchMore } = useQuery(FEED_QUERY, {
    variables: { limit: 10, offset: 0 },
  });

  const [toggleLike] = useMutation(TOGGLE_LIKE_MUTATION, {
    refetchQueries: [{ query: FEED_QUERY, variables: { limit: 10, offset: 0 } }],
  });

  if (loading) return <div>Loading...</div>;
  if (error) return <div>Error: {error.message}</div>;

  return (
    <div className="space-y-4">
      {data.feed.map((post: any) => (
        <PostCard
          key={post.id}
          post={post}
          onLike={() => toggleLike({ variables: { postId: post.id } })}
        />
      ))}

      <button
        onClick={() =>
          fetchMore({
            variables: { offset: data.feed.length },
          })
        }
      >
        Load More
      </button>
    </div>
  );
}
```

## 🎯 GraphQL vs Server Actions Comparison

| Aspect             | GraphQL                            | Server Actions          |
| ------------------ | ---------------------------------- | ----------------------- |
| **Setup**          | Complex (schema, resolvers, types) | Simple (just functions) |
| **Type Safety**    | Needs codegen                      | Native TypeScript       |
| **Learning Curve** | Steep                              | Easy                    |
| **Flexibility**    | Client controls queries            | Server controls data    |
| **Over-fetching**  | Client decides fields              | Server decides fields   |
| **Bundle Size**    | ~50kb (Apollo)                     | ~5kb (TanStack Query)   |
| **Caching**        | Apollo Cache                       | TanStack Query          |
| **Real-time**      | Subscriptions                      | Server-Sent Events      |

## 📚 Learning Resources

- [GraphQL Official Docs](https://graphql.org/learn/)
- [Pothos GraphQL](https://pothos-graphql.dev/)
- [Apollo Server](https://www.apollographql.com/docs/apollo-server/)
- [Apollo Client](https://www.apollographql.com/docs/react/)

## ✅ Summary

You now have **both approaches**:

- **Chapters 1-7**: Server Actions (simpler, recommended)
- **Chapter 8**: GraphQL (more complex, great for learning)

**My Recommendation**: Start with Server Actions to build the app quickly, then learn GraphQL on the side. GraphQL is valuable for:

- Public APIs
- Complex data requirements
- Mobile apps
- Third-party integrations

But for internal Next.js apps, Server Actions are often simpler and faster! 🚀
