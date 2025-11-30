# Quick Reference Guide

## 🚀 Quick Start Commands

```bash
# Install dependencies
npm install drizzle-orm @neondatabase/serverless
npm install -D drizzle-kit
npm install @tanstack/react-query better-auth uploadthing

# Setup database
npx drizzle-kit generate
npx drizzle-kit push

# Run development server
npm run dev

# Build for production
npm run build
npm start
```

## 📁 Project Structure

```
app/
├── (auth)/              # Auth pages (login, register)
├── (main)/              # Protected pages (feed, profile)
├── actions/             # Server Actions
│   ├── posts.ts
│   ├── comments.ts
│   └── users.ts
├── api/
│   ├── auth/[...all]/   # Better-Auth API
│   └── uploadthing/     # File upload API
└── providers.tsx        # TanStack Query provider

lib/
├── db/
│   ├── schema.ts        # Drizzle schema
│   ├── index.ts         # DB connection
│   └── types.ts         # TypeScript types
├── auth/
│   ├── config.ts        # Better-Auth config
│   ├── client.ts        # Client hooks
│   └── server.ts        # Server utilities
└── validations/         # Zod schemas

components/
├── ui/                  # Shadcn components
├── auth/                # Auth forms
├── posts/               # Post components
└── profile/             # Profile components
```

## 🔑 Environment Variables

```env
# Database
DATABASE_URL="postgresql://..."

# Auth
BETTER_AUTH_SECRET="random-secret"
BETTER_AUTH_URL="http://localhost:3000"

# OAuth (optional)
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""

# File Upload
UPLOADTHING_SECRET=""
UPLOADTHING_APP_ID=""
```

## 📝 Common Patterns

### Server Action Template

```typescript
"use server";

import { db } from "@/lib/db";
import { requireAuth } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { schema } from "@/lib/validations/...";

export async function myAction(input: unknown) {
  try {
    // 1. Authenticate
    const user = await requireAuth();

    // 2. Validate
    const validated = schema.parse(input);

    // 3. Database operation
    const result = await db.insert(...).values(...);

    // 4. Revalidate cache
    revalidatePath("/feed");

    return { success: true, data: result };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
```

### TanStack Query Hook Template

```typescript
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

export function useMyQuery() {
  return useQuery({
    queryKey: ["my-data"],
    queryFn: () => myServerAction(),
    staleTime: 60 * 1000,
  });
}

export function useMyMutation() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: myServerAction,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["my-data"] });
    },
  });
}
```

### Component with Server Action

```typescript
"use client";

import { useMyMutation } from "@/hooks/use-my-data";
import { Button } from "@/components/ui/button";

export function MyComponent() {
  const mutation = useMyMutation();

  async function handleAction() {
    const result = await mutation.mutateAsync({ data: "..." });
    if (result.success) {
      // Handle success
    }
  }

  return (
    <Button onClick={handleAction} disabled={mutation.isPending}>
      {mutation.isPending ? "Loading..." : "Submit"}
    </Button>
  );
}
```

## 🗄️ Common Database Queries

### Get Posts with Relations

```typescript
const posts = await db.query.posts.findMany({
  with: {
    author: true,
    likes: true,
    comments: {
      with: { author: true },
      limit: 3,
    },
  },
  orderBy: [desc(posts.createdAt)],
  limit: 10,
});
```

### Check if User Follows Another

```typescript
const isFollowing = await db.query.follows.findFirst({
  where: and(
    eq(follows.followerId, currentUserId),
    eq(follows.followingId, targetUserId),
  ),
});
```

### Get User Stats

```typescript
const [followersCount] = await db
  .select({ count: sql<number>`count(*)` })
  .from(follows)
  .where(eq(follows.followingId, userId));
```

## 🎨 UI Components

### Post Card

```typescript
<PostCard
  post={post}
  onLike={() => toggleLike.mutate(post.id)}
  onComment={() => setShowComments(true)}
/>
```

### Create Post Form

```typescript
<CreatePostForm
  onSuccess={() => {
    queryClient.invalidateQueries({ queryKey: ["feed"] });
  }}
/>
```

## 🔧 Useful Commands

```bash
# Database
npx drizzle-kit studio          # Open Drizzle Studio
npx drizzle-kit generate        # Generate migrations
npx drizzle-kit push            # Push schema to DB

# Development
npm run dev                     # Start dev server
npm run build                   # Build for production
npm run lint                    # Run ESLint

# Deployment
vercel                          # Deploy to Vercel
railway up                      # Deploy to Railway
```

## 🐛 Debugging Tips

### Check Auth Status

```typescript
import { getCurrentUser } from "@/lib/auth/server";

const user = await getCurrentUser();
console.log("Current user:", user);
```

### Inspect TanStack Query Cache

```typescript
import { useQueryClient } from "@tanstack/react-query";

const queryClient = useQueryClient();
console.log(queryClient.getQueryData(["feed"]));
```

### Database Connection Test

```typescript
import { db } from "@/lib/db";
const result = await db.select().from(users).limit(1);
console.log("DB connected:", result);
```

## 📚 Key Documentation Links

- **Main Guide**: [README.md](./README.md)
- **Getting Started**: [01-getting-started.md](./01-getting-started.md)
- **Database Setup**: [02-database-setup.md](./02-database-setup.md)
- **Authentication**: [03-authentication.md](./03-authentication.md)
- **Server Actions**: [04-server-actions.md](./04-server-actions.md)
- **Social Features**: [05-social-features.md](./05-social-features.md)
- **Advanced Topics**: [06-advanced-topics.md](./06-advanced-topics.md)
- **Deployment**: [07-deployment.md](./07-deployment.md)

## 💡 Best Practices

1. **Always validate input** with Zod schemas
2. **Use optimistic updates** for better UX
3. **Implement rate limiting** on mutations
4. **Add indexes** to frequently queried columns
5. **Use Server Components** when possible
6. **Cache with TanStack Query** appropriately
7. **Handle errors gracefully** with try-catch
8. **Revalidate paths** after mutations
9. **Use TypeScript** for type safety
10. **Monitor performance** in production

---

**Need help?** Check the full documentation guides linked above!
