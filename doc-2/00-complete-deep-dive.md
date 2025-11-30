# Complete GraphQL Deep Dive - From REST to GraphQL

## 📚 Table of Contents

1. [REST vs GraphQL - Complete Comparison](#rest-vs-graphql)
2. [Understanding Every Dependency](#dependencies-explained)
3. [How GraphQL Works - Complete Flow](#graphql-flow)
4. [Resolvers Explained](#resolvers-deep-dive)
5. [Request/Response Cycle](#request-response)
6. [TanStack Query Explained](#tanstack-query)
7. [Complete Example Walkthrough](#complete-example)

---

## 1. REST vs GraphQL - Complete Comparison {#rest-vs-graphql}

### Traditional REST API

#### How REST Works

```typescript
// ============================================
// REST API STRUCTURE
// ============================================

// Backend: You create multiple endpoints
// app/api/users/[id]/route.ts
export async function GET(req, { params }) {
  const user = await db.query.users.findFirst({
    where: eq(users.id, params.id),
  });
  return Response.json(user); // Returns ALL user fields
}

// app/api/users/[id]/posts/route.ts
export async function GET(req, { params }) {
  const posts = await db.query.posts.findMany({
    where: eq(posts.userId, params.id),
  });
  return Response.json(posts);
}

// app/api/users/[id]/followers/route.ts
export async function GET(req, { params }) {
  const followers = await db.query.follows.findMany({
    where: eq(follows.followingId, params.id),
  });
  return Response.json(followers);
}
```

#### Frontend: Multiple Requests

```typescript
// ❌ PROBLEM: Need 3 separate requests
async function getUserProfile(userId: string) {
  // Request 1: Get user
  const userRes = await fetch(`/api/users/${userId}`);
  const user = await userRes.json();
  // Returns: { id, username, name, email, bio, avatar, coverImage, createdAt, ... }
  // You only need: username, name, avatar
  // ❌ OVER-FETCHING: Got extra fields you don't need!

  // Request 2: Get posts
  const postsRes = await fetch(`/api/users/${userId}/posts`);
  const posts = await postsRes.json();

  // Request 3: Get followers count
  const followersRes = await fetch(`/api/users/${userId}/followers`);
  const followers = await followersRes.json();

  // ❌ UNDER-FETCHING: Had to make 3 requests!

  return { user, posts, followers };
}
```

### GraphQL API

#### How GraphQL Works

```typescript
// ============================================
// GRAPHQL STRUCTURE
// ============================================

// Backend: ONE endpoint for everything
// app/api/graphql/route.ts

// You define WHAT data exists (Schema)
type User {
  id: ID!
  username: String!
  name: String!
  email: String
  bio: String
  avatar: String
  posts: [Post!]!
  followersCount: Int!
}

// You define HOW to get it (Resolvers)
const resolvers = {
  Query: {
    user: (parent, { id }, context) => {
      return db.query.users.findFirst({ where: eq(users.id, id) });
    }
  },
  User: {
    // Resolver for posts field
    posts: (user, args, context) => {
      return db.query.posts.findMany({ where: eq(posts.userId, user.id) });
    },
    // Resolver for followersCount field
    followersCount: async (user, args, context) => {
      const result = await db.select({ count: sql`count(*)` })
        .from(follows)
        .where(eq(follows.followingId, user.id));
      return result[0].count;
    }
  }
};
```

#### Frontend: Single Request

```typescript
// ✅ SOLUTION: One request, exact data needed
const query = `
  query GetUser($id: ID!) {
    user(id: $id) {
      username
      name
      avatar
      posts {
        id
        content
      }
      followersCount
    }
  }
`;

const data = await graphqlRequest(query, { id: userId });
// Returns ONLY what you asked for:
// {
//   user: {
//     username: "john",
//     name: "John Doe",
//     avatar: "...",
//     posts: [...],
//     followersCount: 150
//   }
// }
// ✅ No over-fetching!
// ✅ No under-fetching!
// ✅ One request!
```

---

## 2. Understanding Every Dependency {#dependencies-explained}

### Server-Side Dependencies

#### 1. `graphql` - Core GraphQL Library

```bash
npm install graphql
```

**What it does:**

- Provides the GraphQL language specification
- Parses GraphQL queries
- Validates queries against schema
- Executes queries

**Example:**

```typescript
import { graphql, buildSchema } from "graphql";

// This is what happens under the hood
const schema = buildSchema(`
  type Query {
    hello: String
  }
`);

const result = await graphql({
  schema,
  source: "{ hello }",
  rootValue: { hello: "world" },
});
// result: { data: { hello: 'world' } }
```

#### 2. `@pothos/core` - Schema Builder

```bash
npm install @pothos/core
```

**What it does:**

- Type-safe schema builder
- Writes schema in TypeScript instead of GraphQL SDL
- Automatic type inference

**Why we use it:**

```typescript
// ❌ Traditional GraphQL (error-prone)
// schema.graphql
type User {
  id: ID!
  name: String!
}

// types.ts (can get out of sync!)
interface User {
  id: string;
  name: string;
}

// ✅ Pothos (type-safe)
const UserType = builder.objectType('User', {
  fields: (t) => ({
    id: t.exposeID('id'),
    name: t.exposeString('name'),
  })
});
// TypeScript knows the types automatically!
```

#### 3. `@pothos/plugin-drizzle` - Drizzle Integration

```bash
npm install @pothos/plugin-drizzle
```

**What it does:**

- Automatically creates GraphQL types from Drizzle schema
- Handles relations automatically
- Reduces boilerplate

**Example:**

```typescript
// Your Drizzle schema
export const users = pgTable("users", {
  id: uuid("id").primaryKey(),
  name: varchar("name", { length: 100 }),
});

// Pothos automatically creates GraphQL type
const UserType = builder.drizzleObject("users", {
  name: "User",
  fields: (t) => ({
    id: t.exposeID("id"),
    name: t.exposeString("name"),
  }),
});
// No manual type definitions needed!
```

#### 4. `@apollo/server` - GraphQL Server

```bash
npm install @apollo/server @as-integrations/next
```

**What it does:**

- HTTP server for GraphQL
- Handles GraphQL requests
- Provides GraphQL Playground (testing UI)
- Manages context (auth, db, etc.)

**How it works:**

```typescript
import { ApolloServer } from "@apollo/server";

const server = new ApolloServer({
  schema, // Your GraphQL schema
});

// Handles requests like:
// POST /api/graphql
// Body: { query: "{ user(id: 1) { name } }" }
// Returns: { data: { user: { name: "John" } } }
```

### Client-Side Dependencies

#### 5. `graphql-request` - GraphQL Client

```bash
npm install graphql-request
```

**What it does:**

- Lightweight GraphQL client (only 3kb!)
- Makes GraphQL requests
- Handles errors

**Why NOT Apollo Client:**

```typescript
// Apollo Client: 50kb, complex setup
import { ApolloClient, InMemoryCache } from "@apollo/client";
const client = new ApolloClient({
  uri: "/api/graphql",
  cache: new InMemoryCache(),
});

// graphql-request: 3kb, simple
import { GraphQLClient } from "graphql-request";
const client = new GraphQLClient("/api/graphql");
```

**How it works:**

```typescript
import { request } from "graphql-request";

// Makes a POST request to /api/graphql
const data = await request("/api/graphql", `query { user(id: "1") { name } }`);

// Under the hood:
// fetch('/api/graphql', {
//   method: 'POST',
//   headers: { 'Content-Type': 'application/json' },
//   body: JSON.stringify({
//     query: 'query { user(id: "1") { name } }'
//   })
// })
```

#### 6. `@tanstack/react-query` - Caching & State Management

```bash
npm install @tanstack/react-query
```

**What it does:**

- Caches API responses
- Manages loading/error states
- Automatic background refetching
- Optimistic updates

**Why we need it:**

```typescript
// ❌ Without TanStack Query
function Feed() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetch('/api/graphql', { ... })
      .then(res => res.json())
      .then(data => setPosts(data.feed))
      .catch(err => setError(err))
      .finally(() => setLoading(false));
  }, []);

  // No caching, no refetching, manual state management
}

// ✅ With TanStack Query
function Feed() {
  const { data, isLoading, error } = useQuery({
    queryKey: ['feed'],
    queryFn: () => graphqlRequest(FEED_QUERY),
  });

  // Automatic caching, refetching, state management!
}
```

---

## 3. How GraphQL Works - Complete Flow {#graphql-flow}

### The Complete Request Flow

```
┌─────────────────────────────────────────────────────────────┐
│ 1. CLIENT (React Component)                                 │
│                                                              │
│  const { data } = useQuery({                                │
│    queryKey: ['feed'],                                      │
│    queryFn: () => graphqlRequest(FEED_QUERY)               │
│  });                                                         │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 2. TANSTACK QUERY                                           │
│                                                              │
│  - Checks cache first                                       │
│  - If stale or missing, calls queryFn                       │
│  - Manages loading/error states                             │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 3. GRAPHQL-REQUEST CLIENT                                   │
│                                                              │
│  POST /api/graphql                                          │
│  Body: {                                                     │
│    query: "query { feed { id content author { name } } }"  │
│  }                                                           │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 4. APOLLO SERVER (app/api/graphql/route.ts)                │
│                                                              │
│  - Receives HTTP request                                    │
│  - Parses GraphQL query                                     │
│  - Creates context (auth, db)                               │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 5. GRAPHQL EXECUTION ENGINE                                 │
│                                                              │
│  - Validates query against schema                           │
│  - Calls appropriate resolvers                              │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 6. RESOLVERS                                                │
│                                                              │
│  Query.feed resolver:                                       │
│    - Gets userId from context                               │
│    - Queries database with Drizzle                          │
│    - Returns posts array                                    │
│                                                              │
│  Post.author resolver (for each post):                      │
│    - Gets author from database                              │
│    - Returns user object                                    │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 7. DATABASE (NeonDB via Drizzle)                           │
│                                                              │
│  SELECT * FROM posts WHERE user_id IN (...)                 │
│  SELECT * FROM users WHERE id IN (...)                      │
└──────────────────┬──────────────────────────────────────────┘
                   │
                   ▼
┌─────────────────────────────────────────────────────────────┐
│ 8. RESPONSE FLOWS BACK                                      │
│                                                              │
│  Database → Resolvers → GraphQL Engine → Apollo Server     │
│  → graphql-request → TanStack Query → React Component      │
│                                                              │
│  Final data: {                                              │
│    feed: [                                                   │
│      { id: "1", content: "...", author: { name: "John" } } │
│    ]                                                         │
│  }                                                           │
└─────────────────────────────────────────────────────────────┘
```

---

## 4. Resolvers Explained {#resolvers-deep-dive}

### What is a Resolver?

**A resolver is a function that returns data for a GraphQL field.**

Think of it like this:

- **GraphQL Schema** = Menu at a restaurant (what's available)
- **Resolver** = Chef (makes the food)
- **Query** = Your order (what you want)

### Resolver Function Signature

```typescript
function resolver(parent, args, context, info) {
  // parent: The result from the parent resolver
  // args: Arguments passed to this field
  // context: Shared data (db, user, etc.)
  // info: Query metadata (rarely used)

  return data; // The data for this field
}
```

### Example: Complete Resolver Chain

```typescript
// ============================================
// QUERY
// ============================================
const query = `
  query {
    user(username: "john") {
      name
      posts {
        content
      }
    }
  }
`;

// ============================================
// RESOLVERS EXECUTION
// ============================================

// Step 1: Query.user resolver
Query: {
  user: async (parent, args, context) => {
    // parent: undefined (root query)
    // args: { username: "john" }
    // context: { db, userId }

    console.log('Resolver 1: Query.user');
    console.log('args:', args); // { username: "john" }

    const user = await context.db.query.users.findFirst({
      where: eq(users.username, args.username)
    });

    console.log('Returning:', user);
    // Returns: { id: "1", name: "John Doe", ... }

    return user; // This becomes 'parent' for User resolvers
  }
}

// Step 2: User.name resolver
User: {
  name: (parent, args, context) => {
    // parent: { id: "1", name: "John Doe", ... } (from Query.user)
    // args: {} (no arguments for this field)

    console.log('Resolver 2: User.name');
    console.log('parent:', parent);

    return parent.name; // "John Doe"
  },

  // Step 3: User.posts resolver
  posts: async (parent, args, context) => {
    // parent: { id: "1", name: "John Doe", ... }

    console.log('Resolver 3: User.posts');
    console.log('parent.id:', parent.id);

    const posts = await context.db.query.posts.findMany({
      where: eq(posts.userId, parent.id)
    });

    console.log('Returning:', posts);
    // Returns: [{ id: "1", content: "Hello", userId: "1" }, ...]

    return posts; // Array of posts
  }
}

// Step 4: Post.content resolver (for each post)
Post: {
  content: (parent, args, context) => {
    // parent: { id: "1", content: "Hello", userId: "1" }
    // This runs for EACH post in the array

    console.log('Resolver 4: Post.content');
    console.log('parent:', parent);

    return parent.content; // "Hello"
  }
}

// ============================================
// FINAL RESULT
// ============================================
// {
//   user: {
//     name: "John Doe",
//     posts: [
//       { content: "Hello" },
//       { content: "World" }
//     ]
//   }
// }
```

### Resolver Types

#### 1. Query Resolvers (Read Data)

```typescript
builder.queryFields((t) => ({
  // Get single user
  user: t.field({
    type: UserType,
    args: {
      username: t.arg.string({ required: true }),
    },
    resolve: async (parent, args, ctx) => {
      // This is like: GET /api/users/:username
      return await ctx.db.query.users.findFirst({
        where: eq(users.username, args.username),
      });
    },
  }),

  // Get list of posts
  feed: t.field({
    type: [PostType],
    args: {
      limit: t.arg.int({ defaultValue: 10 }),
    },
    resolve: async (parent, args, ctx) => {
      // This is like: GET /api/feed?limit=10
      return await ctx.db.query.posts.findMany({
        limit: args.limit,
        orderBy: [desc(posts.createdAt)],
      });
    },
  }),
}));
```

#### 2. Mutation Resolvers (Write Data)

```typescript
builder.mutationFields((t) => ({
  createPost: t.field({
    type: PostType,
    args: {
      content: t.arg.string({ required: true }),
    },
    resolve: async (parent, args, ctx) => {
      // This is like: POST /api/posts

      // 1. Check auth
      if (!ctx.userId) throw new Error("Unauthorized");

      // 2. Validate
      if (args.content.length === 0) throw new Error("Content required");

      // 3. Insert to database
      const [post] = await ctx.db
        .insert(posts)
        .values({
          userId: ctx.userId,
          content: args.content,
        })
        .returning();

      // 4. Return created post
      return post;
    },
  }),
}));
```

#### 3. Field Resolvers (Computed Fields)

```typescript
const UserType = builder.drizzleObject("users", {
  name: "User",
  fields: (t) => ({
    // Simple field (from database)
    name: t.exposeString("name"),

    // Computed field (calculated)
    followersCount: t.int({
      resolve: async (user, args, ctx) => {
        // user = parent object from database
        // Calculate followers count
        const result = await ctx.db
          .select({ count: sql`count(*)::int` })
          .from(follows)
          .where(eq(follows.followingId, user.id));

        return result[0].count;
      },
    }),

    // Relation field
    posts: t.relation("posts", {
      args: {
        limit: t.arg.int({ defaultValue: 10 }),
      },
      query: (args) => ({
        limit: args.limit,
      }),
    }),
  }),
});
```

---

## 5. Request/Response Cycle {#request-response}

### Complete Example: Creating a Post

#### Step 1: Client Makes Request

```typescript
// components/posts/create-post-form.tsx
"use client";

import { useCreatePost } from "@/hooks/use-posts";

export function CreatePostForm() {
  const createPost = useCreatePost();

  async function handleSubmit(content: string) {
    // This triggers the entire flow
    const result = await createPost.mutateAsync({ content });
    console.log("Post created:", result);
  }
}
```

#### Step 2: TanStack Query Hook

```typescript
// hooks/use-posts.ts
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { graphqlRequest } from "@/lib/graphql-client/client";
import { CREATE_POST_MUTATION } from "@/lib/graphql-client/mutations";

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    // This function is called when you call mutateAsync()
    mutationFn: (variables: { content: string }) => {
      console.log("TanStack Query: Calling mutation");
      return graphqlRequest(CREATE_POST_MUTATION, variables);
    },

    // After successful mutation
    onSuccess: (data) => {
      console.log("TanStack Query: Mutation succeeded");
      console.log("Data:", data);

      // Invalidate feed cache to refetch
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },

    // If mutation fails
    onError: (error) => {
      console.error("TanStack Query: Mutation failed", error);
    },
  });
}
```

#### Step 3: GraphQL Mutation Definition

```typescript
// lib/graphql-client/mutations.ts
import { gql } from "graphql-request";

export const CREATE_POST_MUTATION = gql`
  mutation CreatePost($content: String!) {
    createPost(content: $content) {
      id
      content
      createdAt
      author {
        id
        username
        name
        avatar
      }
    }
  }
`;
```

#### Step 4: GraphQL Request Client

```typescript
// lib/graphql-client/client.ts
import { GraphQLClient } from "graphql-request";

const client = new GraphQLClient("/api/graphql", {
  credentials: "include", // Send cookies
});

export async function graphqlRequest(query: string, variables?: any) {
  console.log("GraphQL Client: Making request");
  console.log("Query:", query);
  console.log("Variables:", variables);

  try {
    // Makes HTTP POST request
    const data = await client.request(query, variables);

    console.log("GraphQL Client: Response received");
    console.log("Data:", data);

    return data;
  } catch (error) {
    console.error("GraphQL Client: Error", error);
    throw error;
  }
}

// Under the hood, this does:
// fetch('/api/graphql', {
//   method: 'POST',
//   headers: {
//     'Content-Type': 'application/json',
//     'Cookie': '...' // Auth cookies
//   },
//   body: JSON.stringify({
//     query: 'mutation CreatePost($content: String!) { ... }',
//     variables: { content: 'Hello World' }
//   })
// })
```

#### Step 5: Apollo Server Receives Request

```typescript
// app/api/graphql/route.ts
import { ApolloServer } from "@apollo/server";
import { startServerAndCreateNextHandler } from "@as-integrations/next";
import { schema } from "@/lib/graphql/schema";
import { createContext } from "@/lib/graphql/context";

const server = new ApolloServer({
  schema,
});

const handler = startServerAndCreateNextHandler(server, {
  context: async (req) => {
    console.log("Apollo Server: Request received");

    // Create context for this request
    const context = await createContext();

    console.log("Apollo Server: Context created");
    console.log("User ID:", context.userId);

    return context;
  },
});

export { handler as POST };
```

#### Step 6: Context Creation

```typescript
// lib/graphql/context.ts
import { cookies } from "next/headers";
import { db } from "@/lib/db";

export async function createContext() {
  console.log("Context: Creating context");

  // Get auth cookie
  const cookieStore = await cookies();
  const sessionToken = cookieStore.get("better-auth.session_token")?.value;

  if (!sessionToken) {
    console.log("Context: No session token");
    return { db, userId: null, user: null };
  }

  // Verify session and get user
  const session = await verifySession(sessionToken);

  if (!session) {
    console.log("Context: Invalid session");
    return { db, userId: null, user: null };
  }

  const user = await db.query.users.findFirst({
    where: eq(users.id, session.userId),
  });

  console.log("Context: User authenticated:", user.username);

  return {
    db,
    userId: session.userId,
    user,
  };
}
```

#### Step 7: Resolver Executes

```typescript
// lib/graphql/mutations/posts.ts
import { builder } from "../builder";
import { posts } from "@/lib/db/schema";
import { requireAuth } from "../context";

builder.mutationFields((t) => ({
  createPost: t.field({
    type: PostType,
    args: {
      content: t.arg.string({ required: true }),
    },
    resolve: async (parent, args, ctx) => {
      console.log("Resolver: createPost called");
      console.log("Args:", args); // { content: "Hello World" }
      console.log("Context user:", ctx.user?.username);

      // 1. Check authentication
      const { userId } = requireAuth(ctx);
      console.log("Resolver: User authenticated:", userId);

      // 2. Validate input
      if (args.content.length === 0) {
        throw new Error("Content cannot be empty");
      }
      if (args.content.length > 500) {
        throw new Error("Content too long");
      }

      // 3. Insert to database
      console.log("Resolver: Inserting to database");
      const [post] = await ctx.db
        .insert(posts)
        .values({
          userId,
          content: args.content,
        })
        .returning();

      console.log("Resolver: Post created:", post.id);

      // 4. Return post
      return post;
      // GraphQL will automatically resolve nested fields (author)
    },
  }),
}));
```

#### Step 8: Database Query

```typescript
// Drizzle executes SQL
await ctx.db.insert(posts).values({ userId, content }).returning();

// Translates to:
// INSERT INTO posts (id, user_id, content, created_at, updated_at, likes_count, comments_count)
// VALUES (gen_random_uuid(), '123', 'Hello World', NOW(), NOW(), 0, 0)
// RETURNING *;

// Returns:
// {
//   id: 'abc-123',
//   userId: '123',
//   content: 'Hello World',
//   createdAt: Date,
//   updatedAt: Date,
//   likesCount: 0,
//   commentsCount: 0
// }
```

#### Step 9: Nested Field Resolution

```typescript
// GraphQL sees you requested 'author' field
// Automatically calls Post.author resolver

Post: {
  author: t.relation('author'),
  // Pothos automatically creates this resolver:
  // async (post, args, ctx) => {
  //   return await ctx.db.query.users.findFirst({
  //     where: eq(users.id, post.userId)
  //   });
  // }
}

// Executes:
// SELECT * FROM users WHERE id = '123';
```

#### Step 10: Response Sent Back

```typescript
// Apollo Server formats response
{
  "data": {
    "createPost": {
      "id": "abc-123",
      "content": "Hello World",
      "createdAt": "2024-01-01T00:00:00Z",
      "author": {
        "id": "123",
        "username": "john",
        "name": "John Doe",
        "avatar": "https://..."
      }
    }
  }
}
```

#### Step 11: Client Receives Response

```typescript
// graphql-request receives response
// TanStack Query caches it
// React component re-renders with new data

// Component state:
createPost.isSuccess; // true
createPost.data; // { createPost: { ... } }

// Feed is automatically refetched because we invalidated it
queryClient.invalidateQueries({ queryKey: ["feed"] });
```

---

## 6. TanStack Query Explained {#tanstack-query}

### What Problem Does It Solve?

```typescript
// ❌ WITHOUT TanStack Query
function Feed() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchPosts()
      .then(setPosts)
      .catch(setError)
      .finally(() => setLoading(false));
  }, []);

  // Problems:
  // 1. No caching - refetches every render
  // 2. Manual loading/error states
  // 3. No background refetching
  // 4. No optimistic updates
  // 5. Lots of boilerplate
}

// ✅ WITH TanStack Query
function Feed() {
  const { data, isLoading, error } = useQuery({
    queryKey: ["feed"],
    queryFn: fetchPosts,
  });

  // Benefits:
  // 1. Automatic caching
  // 2. Automatic loading/error states
  // 3. Background refetching
  // 4. Optimistic updates support
  // 5. Minimal boilerplate
}
```

### How TanStack Query Works

```typescript
// 1. QUERY KEY - Unique identifier for cached data
queryKey: ['feed']
queryKey: ['user', username]
queryKey: ['post', postId]

// 2. QUERY FUNCTION - How to fetch data
queryFn: () => graphqlRequest(FEED_QUERY)

// 3. CACHE - Stores results
// Cache structure:
{
  'feed': {
    data: [...posts],
    dataUpdatedAt: 1234567890,
    status: 'success'
  },
  'user-john': {
    data: { username: 'john', ... },
    dataUpdatedAt: 1234567890,
    status: 'success'
  }
}

// 4. STALE TIME - How long data is considered fresh
staleTime: 30 * 1000 // 30 seconds

// Timeline:
// 0s: Data fetched, marked as FRESH
// 30s: Data marked as STALE
// Next render: Refetch in background, show stale data meanwhile

// 5. GC TIME - How long to keep unused data
gcTime: 5 * 60 * 1000 // 5 minutes

// Timeline:
// 0s: Component unmounts, data marked as INACTIVE
// 5m: Data removed from cache if still inactive
```

### Cache Invalidation

```typescript
const queryClient = useQueryClient();

// Invalidate specific query
queryClient.invalidateQueries({ queryKey: ["feed"] });
// Marks data as stale, triggers refetch

// Invalidate multiple queries
queryClient.invalidateQueries({ queryKey: ["user"] });
// Invalidates: ['user', 'john'], ['user', 'jane'], etc.

// Set data directly (no refetch)
queryClient.setQueryData(["user", "john"], newUserData);

// Get cached data
const cachedData = queryClient.getQueryData(["feed"]);
```

### Optimistic Updates

```typescript
export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId) => graphqlRequest(TOGGLE_LIKE, { postId }),

    // BEFORE mutation is sent to server
    onMutate: async (postId) => {
      // 1. Cancel any outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["feed"] });

      // 2. Snapshot current data (for rollback)
      const previousFeed = queryClient.getQueryData(["feed"]);

      // 3. Optimistically update cache
      queryClient.setQueryData(["feed"], (old) => {
        return {
          ...old,
          pages: old.pages.map((page) => ({
            ...page,
            feed: page.feed.map((post) =>
              post.id === postId
                ? {
                    ...post,
                    isLiked: !post.isLiked, // Toggle immediately
                    likesCount: post.isLiked
                      ? post.likesCount - 1
                      : post.likesCount + 1,
                  }
                : post,
            ),
          })),
        };
      });

      // 4. Return context for rollback
      return { previousFeed };
    },

    // IF mutation fails
    onError: (err, variables, context) => {
      // Rollback to previous data
      queryClient.setQueryData(["feed"], context.previousFeed);
    },

    // AFTER mutation completes (success or error)
    onSettled: () => {
      // Refetch to ensure data is correct
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

// User experience:
// 1. User clicks like button
// 2. UI updates INSTANTLY (optimistic)
// 3. Request sent to server
// 4. If success: UI already correct
// 5. If error: UI rolls back, shows error
```

---

## 7. Complete Example Walkthrough {#complete-example}

Let's trace a complete user action from click to UI update.

### Scenario: User Likes a Post

```typescript
// ============================================
// 1. USER CLICKS LIKE BUTTON
// ============================================

// components/posts/post-card.tsx
export function PostCard({ post }) {
  const toggleLike = useToggleLike();

  return (
    <button onClick={() => toggleLike.mutate(post.id)}>
      {post.isLiked ? '❤️' : '🤍'} {post.likesCount}
    </button>
  );
}

// ============================================
// 2. TANSTACK QUERY HOOK
// ============================================

// hooks/use-posts.ts
export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => {
      console.log('🔵 TanStack Query: Starting mutation for post', postId);
      return graphqlRequest(TOGGLE_LIKE_MUTATION, { postId });
    },

    onMutate: async (postId) => {
      console.log('🟡 TanStack Query: Optimistic update');

      // Cancel refetches
      await queryClient.cancelQueries({ queryKey: ['feed'] });

      // Snapshot
      const previous = queryClient.getQueryData(['feed']);

      // Update cache optimistically
      queryClient.setQueryData(['feed'], (old: any) => ({
        ...old,
        pages: old.pages.map((page: any) => ({
          ...page,
          feed: page.feed.map((p: any) =>
            p.id === postId
              ? { ...p, isLiked: !p.isLiked, likesCount: p.isLiked ? p.likesCount - 1 : p.likesCount + 1 }
              : p
          )
        }))
      }));

      console.log('✅ TanStack Query: UI updated optimistically');

      return { previous };
    },

    onError: (err, postId, context) => {
      console.log('❌ TanStack Query: Error, rolling back');
      queryClient.setQueryData(['feed'], context?.previous);
    },

    onSuccess: () => {
      console.log('✅ TanStack Query: Mutation succeeded');
    },
  });
}

// ============================================
// 3. GRAPHQL MUTATION
// ============================================

// lib/graphql-client/mutations.ts
export const TOGGLE_LIKE_MUTATION = gql`
  mutation ToggleLike($postId: ID!) {
    toggleLike(postId: $postId)
  }
`;

// ============================================
// 4. GRAPHQL REQUEST
// ============================================

// lib/graphql-client/client.ts
export async function graphqlRequest(query: string, variables: any) {
  console.log('🌐 GraphQL Client: Sending request');
  console.log('   Query:', query);
  console.log('   Variables:', variables);

  const response = await fetch('/api/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include',
    body: JSON.stringify({ query, variables })
  });

  const data = await response.json();
  console.log('🌐 GraphQL Client: Response received', data);

  return data;
}

// ============================================
// 5. APOLLO SERVER
// ============================================

// app/api/graphql/route.ts
const handler = startServerAndCreateNextHandler(server, {
  context: async (req) => {
    console.log('🚀 Apollo Server: Request received');

    const context = await createContext();
    console.log('🚀 Apollo Server: Context created, user:', context.user?.username);

    return context;
  },
});

// ============================================
// 6. RESOLVER
// ============================================

// lib/graphql/mutations/posts.ts
builder.mutationFields((t) => ({
  toggleLike: t.field({
    type: 'Boolean',
    args: { postId: t.arg.id({ required: true }) },
    resolve: async (parent, args, ctx) => {
      console.log('⚙️ Resolver: toggleLike called');
      console.log('   Post ID:', args.postId);
      console.log('   User ID:', ctx.userId);

      const { userId } = requireAuth(ctx);

      // Check if already liked
      const existingLike = await ctx.db.query.likes.findFirst({
        where: and(
          eq(likes.postId, args.postId),
          eq(likes.userId, userId)
        )
      });

      if (existingLike) {
        console.log('⚙️ Resolver: Unlike');

        // Delete like
        await ctx.db.delete(likes).where(eq(likes.id, existingLike.id));

        // Decrement count
        await ctx.db
          .update(posts)
          .set({ likesCount: sql`${posts.likesCount} - 1` })
          .where(eq(posts.id, args.postId));

        console.log('✅ Resolver: Unliked');
        return false;
      } else {
        console.log('⚙️ Resolver: Like');

        // Insert like
        await ctx.db.insert(likes).values({
          postId: args.postId,
          userId,
        });

        // Increment count
        await ctx.db
          .update(posts)
          .set({ likesCount: sql`${posts.likesCount} + 1` })
          .where(eq(posts.id, args.postId));

        console.log('✅ Resolver: Liked');
        return true;
      }
    },
  }),
}));

// ============================================
// 7. DATABASE
// ============================================

// Drizzle executes:
// INSERT INTO likes (id, post_id, user_id, created_at)
// VALUES (gen_random_uuid(), 'post-123', 'user-456', NOW());

// UPDATE posts
// SET likes_count = likes_count + 1
// WHERE id = 'post-123';

// ============================================
// 8. RESPONSE FLOWS BACK
// ============================================

// Database → Resolver → Apollo Server → HTTP Response
// → graphql-request → TanStack Query → React Component

// Final result:
// - UI already updated (optimistic)
// - Server confirms change
// - Cache stays updated
// - No page reload needed!
```

---

## Summary

### Key Takeaways

1. **GraphQL** = One endpoint, flexible queries
2. **Resolvers** = Functions that fetch data for each field
3. **Pothos** = Type-safe schema builder
4. **Apollo Server** = Handles GraphQL HTTP requests
5. **graphql-request** = Lightweight client (3kb)
6. **TanStack Query** = Caching + state management
7. **Drizzle** = Database ORM

### Data Flow

```
User Click → TanStack Query → graphql-request → Apollo Server
→ Resolver → Drizzle → Database → Response → Cache → UI Update
```

### Why This Stack?

- ✅ **Type-safe**: TypeScript everywhere
- ✅ **Efficient**: One request, exact data
- ✅ **Fast**: Smart caching, optimistic updates
- ✅ **Simple**: Less code than REST
- ✅ **Scalable**: Easy to add features

---

**You now understand the complete GraphQL flow!** 🎉
