# GraphQL + TanStack Query Quick Reference

## 🚀 Quick Commands

```bash
# Install dependencies
npm install graphql @pothos/core @pothos/plugin-drizzle
npm install @apollo/server @as-integrations/next
npm install @tanstack/react-query graphql-request

# Database
npx drizzle-kit generate
npx drizzle-kit push
npx drizzle-kit studio

# Development
npm run dev
```

## 📁 File Structure

```
lib/
├── graphql/
│   ├── builder.ts           # Pothos schema builder
│   ├── schema.ts            # Complete schema
│   ├── context.ts           # GraphQL context
│   ├── types/               # Type definitions
│   ├── queries/             # Query resolvers
│   └── mutations/           # Mutation resolvers
├── graphql-client/
│   ├── client.ts            # GraphQL request client
│   ├── queries.ts           # Client queries
│   └── mutations.ts         # Client mutations
└── db/
    ├── schema.ts            # Drizzle schema
    └── index.ts             # DB connection

hooks/
├── use-posts.ts             # Post hooks
├── use-users.ts             # User hooks
└── use-comments.ts          # Comment hooks
```

## 🔧 Common Patterns

### Define GraphQL Type

```typescript
import { builder } from "../builder";

export const UserType = builder.drizzleObject("users", {
  name: "User",
  fields: (t) => ({
    id: t.exposeID("id"),
    username: t.exposeString("username"),
    name: t.exposeString("name"),

    // Computed field
    followersCount: t.int({
      resolve: async (user, args, ctx) => {
        // Calculate and return
      },
    }),
  }),
});
```

### Define Query

```typescript
builder.queryFields((t) => ({
  user: t.field({
    type: UserType,
    args: {
      username: t.arg.string({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      return await ctx.db.query.users.findFirst({
        where: eq(users.username, args.username),
      });
    },
  }),
}));
```

### Define Mutation

```typescript
builder.mutationFields((t) => ({
  createPost: t.field({
    type: PostType,
    args: {
      content: t.arg.string({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      const [post] = await ctx.db
        .insert(posts)
        .values({ userId, content: args.content })
        .returning();

      return post;
    },
  }),
}));
```

### Client Query

```typescript
export const FEED_QUERY = gql`
  query Feed($limit: Int) {
    feed(limit: $limit) {
      id
      content
      author {
        username
        avatar
      }
    }
  }
`;
```

### TanStack Query Hook

```typescript
export function useFeed() {
  return useQuery({
    queryKey: ["feed"],
    queryFn: () => graphqlRequest(FEED_QUERY, { limit: 10 }),
    staleTime: 30 * 1000,
  });
}
```

### Mutation Hook with Optimistic Update

```typescript
export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) =>
      graphqlRequest(TOGGLE_LIKE_MUTATION, { postId }),
    onMutate: async (postId) => {
      await queryClient.cancelQueries({ queryKey: ["feed"] });
      const previous = queryClient.getQueryData(["feed"]);

      queryClient.setQueryData(["feed"], (old: any) => {
        // Update optimistically
      });

      return { previous };
    },
    onError: (err, variables, context) => {
      queryClient.setQueryData(["feed"], context?.previous);
    },
  });
}
```

### Use in Component

```typescript
"use client";

import { useFeed, useToggleLike } from "@/hooks/use-posts";

export function Feed() {
  const { data, isLoading } = useFeed();
  const toggleLike = useToggleLike();

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      {data.feed.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onLike={() => toggleLike.mutate(post.id)}
        />
      ))}
    </div>
  );
}
```

## 🎯 Cache Strategies

```typescript
// Static data (long cache)
staleTime: 5 * 60 * 1000,  // 5 minutes

// Dynamic data (short cache)
staleTime: 30 * 1000,  // 30 seconds

// Real-time (polling)
refetchInterval: 30 * 1000,  // Poll every 30s

// Invalidate after mutation
queryClient.invalidateQueries({ queryKey: ["feed"] });

// Prefetch on hover
queryClient.prefetchQuery({
  queryKey: ["user", username],
  queryFn: () => fetchUser(username),
});
```

## 🐛 Debugging

```typescript
// Check GraphQL endpoint
http://localhost:3000/api/graphql

// React Query DevTools
<ReactQueryDevtools initialIsOpen={false} />

// Log cache
const queryClient = useQueryClient();
console.log(queryClient.getQueryData(["feed"]));
```

## 📚 Key Differences from Server Actions

| Aspect      | GraphQL             | Server Actions   |
| ----------- | ------------------- | ---------------- |
| **API**     | GraphQL endpoint    | Direct functions |
| **Client**  | graphql-request     | Direct import    |
| **Queries** | GraphQL queries     | Function calls   |
| **Types**   | Schema + TypeScript | TypeScript only  |
| **Caching** | TanStack Query      | TanStack Query   |

## ✅ Best Practices

1. **Use hierarchical query keys**: `["users", username, "posts"]`
2. **Invalidate smartly**: Only invalidate what changed
3. **Optimistic updates**: For instant feedback
4. **Prefetch**: On hover/scroll
5. **Error handling**: Always handle GraphQL errors
6. **Auth in context**: Pass user via GraphQL context
7. **Validate inputs**: Use Zod schemas
8. **Use DevTools**: Debug with React Query DevTools

---

**Full Documentation**: See individual chapter files for complete details!
