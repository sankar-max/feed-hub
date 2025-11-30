# Chapter 6: Advanced Topics

## 🚀 Performance Optimization

### 1. Database Indexing

We already added indexes in our schema, but let's understand why:

```typescript
// Good: Indexed query (fast)
await db.query.posts.findMany({
  where: eq(posts.userId, userId), // userId has an index
});

// Bad: Non-indexed query (slow)
await db.query.posts.findMany({
  where: like(posts.content, "%search%"), // content has no index
});
```

### 2. TanStack Query Caching Strategy

```typescript
// Aggressive caching for static data
export function useUserProfile(username: string) {
  return useQuery({
    queryKey: ["profile", username],
    queryFn: () => getProfile(username),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}

// Short cache for dynamic data
export function useFeed() {
  return useQuery({
    queryKey: ["feed"],
    queryFn: () => getFeed(),
    staleTime: 30 * 1000, // 30 seconds
    refetchOnWindowFocus: true,
  });
}
```

### 3. Optimistic Updates

Already implemented in `useToggleLike`, but here's the pattern:

```typescript
export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: toggleLike,
    onMutate: async (postId) => {
      // 1. Cancel outgoing refetches
      await queryClient.cancelQueries({ queryKey: ["feed"] });

      // 2. Snapshot previous value
      const previous = queryClient.getQueryData(["feed"]);

      // 3. Optimistically update
      queryClient.setQueryData(["feed"], (old) => {
        // Update logic
      });

      // 4. Return context for rollback
      return { previous };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(["feed"], context?.previous);
    },
    onSettled: () => {
      // Refetch after mutation
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}
```

## 🔍 Search Functionality

### Full-Text Search with PostgreSQL

Update `lib/db/schema.ts` to add search indexes:

```typescript
import { sql } from "drizzle-orm";

// Add to users table
export const users = pgTable(
  "users",
  {
    // ... existing fields
    searchVector: sql`tsvector GENERATED ALWAYS AS (
      to_tsvector('english', coalesce(name, '') || ' ' || coalesce(username, '') || ' ' || coalesce(bio, ''))
    ) STORED`,
  },
  (table) => ({
    // ... existing indexes
    searchIdx: index("users_search_idx").using("gin", table.searchVector),
  }),
);
```

Create `app/actions/search.ts`:

```typescript
"use server";

import { db } from "@/lib/db";
import { users, posts } from "@/lib/db/schema";
import { sql } from "drizzle-orm";

export async function searchUsers(query: string) {
  try {
    const results = await db
      .select({
        id: users.id,
        username: users.username,
        name: users.name,
        avatar: users.avatar,
        bio: users.bio,
      })
      .from(users)
      .where(sql`${users.searchVector} @@ plainto_tsquery('english', ${query})`)
      .limit(20);

    return { success: true, data: results };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function searchPosts(query: string) {
  try {
    const results = await db.query.posts.findMany({
      where: sql`to_tsvector('english', ${posts.content}) @@ plainto_tsquery('english', ${query})`,
      with: {
        author: {
          columns: {
            id: true,
            username: true,
            name: true,
            avatar: true,
          },
        },
      },
      limit: 20,
    });

    return { success: true, data: results };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
```

## ⚡ Real-Time Updates

### Option 1: Polling (Simple)

```typescript
export function useFeed() {
  return useQuery({
    queryKey: ["feed"],
    queryFn: getFeed,
    refetchInterval: 30000, // Poll every 30 seconds
  });
}
```

### Option 2: Server-Sent Events (Better)

Create `app/api/events/route.ts`:

```typescript
import { getCurrentUser } from "@/lib/auth/server";

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const encoder = new TextEncoder();
  const stream = new ReadableStream({
    start(controller) {
      // Send initial connection message
      controller.enqueue(
        encoder.encode(`data: ${JSON.stringify({ type: "connected" })}\n\n`),
      );

      // Set up interval to send updates
      const interval = setInterval(async () => {
        // Check for new notifications, posts, etc.
        const data = { type: "update", timestamp: Date.now() };
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(data)}\n\n`));
      }, 5000);

      // Cleanup on close
      request.signal.addEventListener("abort", () => {
        clearInterval(interval);
        controller.close();
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
    },
  });
}
```

Client-side hook:

```typescript
"use client";

import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";

export function useRealtimeUpdates() {
  const queryClient = useQueryClient();

  useEffect(() => {
    const eventSource = new EventSource("/api/events");

    eventSource.onmessage = (event) => {
      const data = JSON.parse(event.data);

      if (data.type === "update") {
        // Invalidate queries to refetch
        queryClient.invalidateQueries({ queryKey: ["feed"] });
        queryClient.invalidateQueries({ queryKey: ["notifications"] });
      }
    };

    return () => eventSource.close();
  }, [queryClient]);
}
```

## 🎨 Image Optimization

### Next.js Image Component

```typescript
import Image from "next/image";

export function PostImage({ src, alt }: { src: string; alt: string }) {
  return (
    <div className="relative aspect-video">
      <Image
        src={src}
        alt={alt}
        fill
        className="object-cover rounded-lg"
        sizes="(max-width: 768px) 100vw, (max-width: 1200px) 50vw, 33vw"
        priority={false}
      />
    </div>
  );
}
```

## 📊 Analytics & Monitoring

### Track User Actions

```typescript
// lib/analytics.ts
export function trackEvent(event: string, properties?: Record<string, any>) {
  if (typeof window !== "undefined") {
    // Send to your analytics service
    console.log("Event:", event, properties);

    // Example: PostHog, Mixpanel, Google Analytics
    // posthog.capture(event, properties);
  }
}

// Usage in components
import { trackEvent } from "@/lib/analytics";

function handleLike(postId: string) {
  trackEvent("post_liked", { postId });
  toggleLike.mutate(postId);
}
```

## 🔒 Rate Limiting

Create `lib/rate-limit.ts`:

```typescript
import { LRUCache } from "lru-cache";

type RateLimitOptions = {
  interval: number;
  uniqueTokenPerInterval: number;
};

export function rateLimit(options: RateLimitOptions) {
  const tokenCache = new LRUCache({
    max: options.uniqueTokenPerInterval,
    ttl: options.interval,
  });

  return {
    check: (limit: number, token: string) =>
      new Promise<void>((resolve, reject) => {
        const tokenCount = (tokenCache.get(token) as number[]) || [0];
        if (tokenCount[0] === 0) {
          tokenCache.set(token, [1]);
          resolve();
        } else if (tokenCount[0] < limit) {
          tokenCount[0] += 1;
          tokenCache.set(token, tokenCount);
          resolve();
        } else {
          reject(new Error("Rate limit exceeded"));
        }
      }),
  };
}

// Usage in Server Actions
const limiter = rateLimit({
  interval: 60 * 1000, // 1 minute
  uniqueTokenPerInterval: 500,
});

export async function createPost(input: unknown) {
  const user = await requireAuth();

  try {
    await limiter.check(10, user.id); // 10 posts per minute
  } catch {
    return { success: false, error: "Too many requests" };
  }

  // ... rest of the function
}
```

## 🧪 Testing

### Unit Tests with Vitest

```bash
npm install -D vitest @testing-library/react @testing-library/jest-dom
```

Create `lib/utils.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { formatRelativeTime } from "./utils";

describe("formatRelativeTime", () => {
  it("should return 'just now' for recent times", () => {
    const now = new Date();
    expect(formatRelativeTime(now)).toBe("just now");
  });

  it("should return minutes ago", () => {
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    expect(formatRelativeTime(fiveMinutesAgo)).toBe("5m ago");
  });
});
```

## 📚 What's Next?

In the final chapter, we'll cover deployment!

---

**Continue to:** [Chapter 7: Deployment](./07-deployment.md)
