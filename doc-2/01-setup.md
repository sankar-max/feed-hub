# Chapter 1: Getting Started with GraphQL

## 🎯 What is GraphQL?

**GraphQL** is a query language for APIs that lets clients request exactly the data they need.

### Traditional REST vs GraphQL

**REST API:**

```javascript
// Need 3 requests for user profile page
GET / api / users / 123; // User info
GET / api / users / 123 / posts; // User's posts
GET / api / users / 123 / followers; // Followers count

// Problem: Over-fetching (get all user fields even if you only need name)
// Problem: Under-fetching (need multiple requests)
```

**GraphQL:**

```graphql
# Single request, exact data needed
query {
  user(id: "123") {
    name
    avatar
    posts(limit: 10) {
      id
      content
    }
    followersCount
  }
}

# ✅ One request
# ✅ Exact fields you need
# ✅ No over-fetching or under-fetching
```

## 🛠️ Project Setup

### Step 1: Create Next.js Project

```bash
# Create new project (or use existing)
npx create-next-app@latest social-graphql \
  --typescript \
  --tailwind \
  --app \
  --eslint

cd social-graphql
```

### Step 2: Install GraphQL Server Dependencies

```bash
# Core GraphQL
bun add graphql

# Pothos - Type-safe GraphQL schema builder
bun add @pothos/core @pothos/plugin-relay @pothos/plugin-drizzle

# Apollo Server for Next.js
bun add @apollo/server @as-integrations/next

# GraphQL Scalars (for Date, DateTime, etc.)
bun add graphql-scalars
```

### Step 3: Install Client Dependencies

```bash
# TanStack Query (React Query)
bun add @tanstack/react-query

# GraphQL Request - lightweight GraphQL client
bun add graphql-request

# Optional: React Query Devtools
bun add @tanstack/react-query-devtools
```

### Step 4: Install Database & Auth

```bash
# Database
bun add drizzle-orm @neondatabase/serverless
bun add -D drizzle-kit

# Authentication
bun add better-auth

# Validation
bun add zod

# Utilities
bun add date-fns nanoid
```

## 📁 Project Structure

Create this folder structure:

```
social-graphql/
├── app/
│   ├── (auth)/
│   │   ├── login/
│   │   └── register/
│   ├── (main)/
│   │   ├── feed/
│   │   ├── profile/[username]/
│   │   └── layout.tsx
│   ├── api/
│   │   ├── graphql/
│   │   │   └── route.ts          # GraphQL endpoint
│   │   └── auth/
│   ├── providers.tsx              # TanStack Query provider
│   ├── layout.tsx
│   └── page.tsx
├── lib/
│   ├── graphql/
│   │   ├── builder.ts             # Pothos schema builder
│   │   ├── schema.ts              # Complete schema
│   │   ├── context.ts             # GraphQL context
│   │   ├── types/                 # GraphQL type definitions
│   │   │   ├── user.ts
│   │   │   ├── post.ts
│   │   │   ├── comment.ts
│   │   │   └── scalars.ts
│   │   ├── queries/               # Query resolvers
│   │   │   ├── users.ts
│   │   │   └── posts.ts
│   │   └── mutations/             # Mutation resolvers
│   │       ├── posts.ts
│   │       ├── comments.ts
│   │       └── users.ts
│   ├── graphql-client/
│   │   ├── client.ts              # GraphQL request client
│   │   ├── queries.ts             # GraphQL queries
│   │   └── mutations.ts           # GraphQL mutations
│   ├── db/
│   │   ├── schema.ts              # Drizzle schema
│   │   ├── index.ts               # DB connection
│   │   └── types.ts               # TypeScript types
│   ├── auth/
│   │   ├── config.ts
│   │   ├── client.ts
│   │   └── server.ts
│   └── validations/
│       ├── post.ts
│       ├── comment.ts
│       └── user.ts
├── hooks/
│   ├── use-posts.ts               # TanStack Query hooks
│   ├── use-users.ts
│   └── use-comments.ts
├── components/
│   ├── ui/
│   ├── posts/
│   ├── profile/
│   └── auth/
├── drizzle.config.ts
├── .env.local
└── package.json
```

## 🔧 Environment Variables

Create `.env.local`:

```env
# Database
DATABASE_URL="postgresql://..."

# Auth
BETTER_AUTH_SECRET="your-secret-here"
BETTER_AUTH_URL="http://localhost:3000"

# GraphQL
NEXT_PUBLIC_GRAPHQL_ENDPOINT="http://localhost:3000/api/graphql"

# Optional: OAuth
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
```

## 📚 Understanding GraphQL Concepts

### 1. Schema

The **schema** defines your API structure:

```graphql
type User {
  id: ID!
  username: String!
  name: String!
  posts: [Post!]!
}

type Post {
  id: ID!
  content: String!
  author: User!
  likes: [Like!]!
}

type Query {
  user(username: String!): User
  feed(limit: Int): [Post!]!
}

type Mutation {
  createPost(content: String!): Post!
  likePost(postId: ID!): Boolean!
}
```

### 2. Queries

**Queries** fetch data (like GET in REST):

```graphql
query GetUser {
  user(username: "john") {
    id
    name
    posts {
      id
      content
    }
  }
}
```

### 3. Mutations

**Mutations** modify data (like POST/PUT/DELETE in REST):

```graphql
mutation CreatePost {
  createPost(content: "Hello GraphQL!") {
    id
    content
    author {
      name
    }
  }
}
```

### 4. Resolvers

**Resolvers** are functions that fetch the data:

```typescript
const resolvers = {
  Query: {
    user: async (parent, { username }, context) => {
      return await context.db.query.users.findFirst({
        where: eq(users.username, username),
      });
    },
  },
  Mutation: {
    createPost: async (parent, { content }, context) => {
      const [post] = await context.db
        .insert(posts)
        .values({
          userId: context.userId,
          content,
        })
        .returning();
      return post;
    },
  },
};
```

## 🎯 Why Pothos?

We're using **Pothos** instead of traditional GraphQL schema definition because:

✅ **Type-safe**: Full TypeScript support  
✅ **Code-first**: Write schema in TypeScript  
✅ **Less boilerplate**: Automatic type inference  
✅ **Drizzle integration**: Works perfectly with Drizzle ORM

**Traditional GraphQL:**

```typescript
// 1. Define schema (schema.graphql)
type User {
  id: ID!
  name: String!
}

// 2. Define TypeScript types (types.ts)
interface User {
  id: string;
  name: string;
}

// 3. Write resolver (resolvers.ts)
// Types can get out of sync! 😰
```

**Pothos:**

```typescript
// Everything in one place, type-safe!
builder.objectType("User", {
  fields: (t) => ({
    id: t.exposeID("id"),
    name: t.exposeString("name"),
  }),
});
// TypeScript knows all types automatically! ✅
```

## 🚀 Quick Example

Here's what we'll build:

**GraphQL Query:**

```graphql
query Feed {
  feed(limit: 10) {
    id
    content
    author {
      username
      avatar
    }
    likesCount
    isLiked
  }
}
```

**React Component with TanStack Query:**

```typescript
import { useQuery } from '@tanstack/react-query';
import { graphqlRequest } from '@/lib/graphql-client';

function Feed() {
  const { data, isLoading } = useQuery({
    queryKey: ['feed'],
    queryFn: () => graphqlRequest(FEED_QUERY),
  });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      {data.feed.map(post => (
        <PostCard key={post.id} post={post} />
      ))}
    </div>
  );
}
```

## ✅ Verification

Check that everything is installed:

```bash
# Check packages
npm list graphql @pothos/core @tanstack/react-query

# Start dev server
npm run dev
```

## 📚 What's Next?

In the next chapter, we'll set up the database with NeonDB and Drizzle ORM (same as the Server Actions guide).

---

**Continue to:** [Chapter 2: Database Setup](./02-database.md)
