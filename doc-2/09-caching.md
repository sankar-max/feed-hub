# Chapter 9: Advanced Caching Strategies with TanStack Query

## 🎯 Understanding TanStack Query Caching

TanStack Query provides powerful caching out of the box. Let's master it!

### Cache Lifecycle

```
Fresh (0-staleTime) → Stale (staleTime-gcTime) → Garbage Collected
     ↓                      ↓                           ↓
  No refetch          Refetch in background        Removed from cache
```

## 📊 Caching Strategies for Social Media

### 1. Static Data (Long Cache)

```typescript
// User profiles - don't change often
export function useUser(username: string) {
  return useQuery({
    queryKey: ["user", username],
    queryFn: () => graphqlRequest(USER_QUERY, { username }),
    staleTime: 5 * 60 * 1000, // 5 minutes
    gcTime: 30 * 60 * 1000, // 30 minutes
  });
}
```

### 2. Dynamic Data (Short Cache)

```typescript
// Feed - changes frequently
export function useFeed() {
  return useInfiniteQuery({
    queryKey: ["feed"],
    queryFn: ({ pageParam = 0 }) => fetchFeed(pageParam),
    staleTime: 30 * 1000, // 30 seconds
    gcTime: 5 * 60 * 1000, // 5 minutes
    refetchOnWindowFocus: true, // Refetch when user returns
  });
}
```

### 3. Real-time Data (Polling)

```typescript
// Notifications - poll for updates
export function useNotifications() {
  return useQuery({
    queryKey: ["notifications"],
    queryFn: fetchNotifications,
    refetchInterval: 30 * 1000, // Poll every 30 seconds
    refetchIntervalInBackground: false, // Stop when tab inactive
  });
}
```

## 🔄 Cache Invalidation Patterns

### Pattern 1: Invalidate After Mutation

```typescript
export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createPost,
    onSuccess: () => {
      // Invalidate all feed queries
      queryClient.invalidateQueries({ queryKey: ["feed"] });

      // Invalidate user's posts
      queryClient.invalidateQueries({ queryKey: ["userPosts"] });
    },
  });
}
```

### Pattern 2: Optimistic Updates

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
      queryClient.setQueryData(["feed"], (old: any) => {
        return {
          ...old,
          pages: old.pages.map((page: any) => ({
            ...page,
            feed: page.feed.map((post: any) =>
              post.id === postId
                ? {
                    ...post,
                    isLiked: !post.isLiked,
                    likesCount: post.isLiked
                      ? post.likesCount - 1
                      : post.likesCount + 1,
                  }
                : post,
            ),
          })),
        };
      });

      return { previous };
    },
    onError: (err, variables, context) => {
      // Rollback on error
      queryClient.setQueryData(["feed"], context?.previous);
    },
    onSettled: () => {
      // Always refetch after mutation
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}
```

### Pattern 3: Partial Updates

```typescript
export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateProfile,
    onSuccess: (data) => {
      // Update cache directly instead of refetching
      queryClient.setQueryData(["me"], data.updateProfile);

      // Also update in user cache
      queryClient.setQueryData(
        ["user", data.updateProfile.username],
        data.updateProfile,
      );
    },
  });
}
```

## 🚀 Prefetching Strategies

### 1. Prefetch on Hover

```typescript
"use client";

import { useQueryClient } from "@tanstack/react-query";
import { graphqlRequest } from "@/lib/graphql-client/client";
import { USER_QUERY } from "@/lib/graphql-client/queries";

export function UserLink({ username }: { username: string }) {
  const queryClient = useQueryClient();

  const prefetchUser = () => {
    queryClient.prefetchQuery({
      queryKey: ["user", username],
      queryFn: () => graphqlRequest(USER_QUERY, { username }),
      staleTime: 60 * 1000,
    });
  };

  return (
    <Link
      href={`/profile/${username}`}
      onMouseEnter={prefetchUser}
      onFocus={prefetchUser}
    >
      @{username}
    </Link>
  );
}
```

### 2. Prefetch Next Page

```typescript
export function useFeedWithPrefetch() {
  const queryClient = useQueryClient();
  const feed = useFeed();

  // Prefetch next page when user scrolls near bottom
  useEffect(() => {
    if (feed.hasNextPage && !feed.isFetchingNextPage) {
      const nextPage = feed.data?.pages.length || 0;

      queryClient.prefetchInfiniteQuery({
        queryKey: ["feed"],
        queryFn: ({ pageParam = 0 }) => fetchFeed(pageParam),
        initialPageParam: nextPage,
      });
    }
  }, [feed.data?.pages.length]);

  return feed;
}
```

## 💾 Persistent Cache (Optional)

Save cache to localStorage:

```typescript
import { QueryClient } from "@tanstack/react-query";
import { createSyncStoragePersister } from "@tanstack/query-sync-storage-persister";
import { persistQueryClient } from "@tanstack/react-query-persist-client";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 1000 * 60 * 60 * 24, // 24 hours
    },
  },
});

const persister = createSyncStoragePersister({
  storage: window.localStorage,
});

persistQueryClient({
  queryClient,
  persister,
  maxAge: 1000 * 60 * 60 * 24, // 24 hours
});
```

## 🎯 Best Practices

### 1. Query Key Structure

```typescript
// Good: Hierarchical keys
["users", username][("users", username, "posts")][
  ("users", username, "posts", postId)
][
  // Bad: Flat keys
  "user-john"
]["john-posts"];
```

### 2. Selective Invalidation

```typescript
// Invalidate all user queries
queryClient.invalidateQueries({ queryKey: ["users"] });

// Invalidate specific user
queryClient.invalidateQueries({ queryKey: ["users", username] });

// Invalidate specific user's posts
queryClient.invalidateQueries({ queryKey: ["users", username, "posts"] });
```

### 3. Background Refetching

```typescript
// Refetch stale data in background
export function useFeed() {
  return useInfiniteQuery({
    queryKey: ["feed"],
    queryFn: fetchFeed,
    staleTime: 30 * 1000,
    refetchOnMount: "always", // Always check for updates
    refetchOnWindowFocus: true, // Refetch when tab becomes active
    refetchOnReconnect: true, // Refetch when internet reconnects
  });
}
```

## 📊 Cache Debugging

Use React Query DevTools:

```typescript
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";

export function Providers({ children }) {
  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} position="bottom-right" />
    </QueryClientProvider>
  );
}
```

## ✅ Summary

**Cache Strategies:**

- ✅ Static data: Long staleTime (5+ minutes)
- ✅ Dynamic data: Short staleTime (30 seconds)
- ✅ Real-time: Polling or subscriptions
- ✅ Optimistic updates for instant feedback
- ✅ Prefetch on hover/scroll
- ✅ Invalidate smartly after mutations

---

**Continue to:** [Chapter 11: Deployment](./11-deployment.md)
