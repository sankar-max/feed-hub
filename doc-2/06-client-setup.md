# Chapter 6: TanStack Query + GraphQL Client Setup

## 🎯 Why TanStack Query Instead of Apollo Client?

| Feature            | TanStack Query + graphql-request | Apollo Client                   |
| ------------------ | -------------------------------- | ------------------------------- |
| **Bundle Size**    | ~13kb                            | ~50kb                           |
| **Learning Curve** | Easy (if you know React Query)   | Steep                           |
| **Flexibility**    | High                             | Opinionated                     |
| **Caching**        | Excellent                        | Excellent                       |
| **DevTools**       | ✅                               | ✅                              |
| **Best For**       | Most apps                        | Complex apps with subscriptions |

## 📦 Step 1: Install Dependencies

```bash
npm install graphql-request graphql
npm install @tanstack/react-query
npm install @tanstack/react-query-devtools
```

## 🔧 Step 2: Create GraphQL Client

Create `lib/graphql-client/client.ts`:

```typescript
import { GraphQLClient } from "graphql-request";

const endpoint = process.env.NEXT_PUBLIC_GRAPHQL_ENDPOINT || "/api/graphql";

export const graphqlClient = new GraphQLClient(endpoint, {
  credentials: "include", // Include cookies for auth
});

// Helper function for requests
export async function graphqlRequest<T = any>(
  query: string,
  variables?: any,
): Promise<T> {
  try {
    return await graphqlClient.request<T>(query);
  } catch (error: any) {
    // Handle GraphQL errors
    if (error.response?.errors) {
      throw new Error(error.response.errors[0].message);
    }
    throw error;
  }
}
```

## 📝 Step 3: Define GraphQL Queries

Create `lib/graphql-client/queries.ts`:

```typescript
import { gql } from "graphql-request";

// ============================================
// USER QUERIES
// ============================================

export const ME_QUERY = gql`
  query Me {
    me {
      id
      username
      name
      email
      avatar
      bio
      coverImage
    }
  }
`;

export const USER_QUERY = gql`
  query User($username: String!) {
    user(username: $username) {
      id
      username
      name
      bio
      avatar
      coverImage
      followersCount
      followingCount
      postsCount
      isFollowing
      createdAt
    }
  }
`;

export const SEARCH_USERS_QUERY = gql`
  query SearchUsers($query: String!, $limit: Int) {
    searchUsers(query: $query, limit: $limit) {
      id
      username
      name
      avatar
      bio
    }
  }
`;

// ============================================
// POST QUERIES
// ============================================

export const FEED_QUERY = gql`
  query Feed($limit: Int, $offset: Int) {
    feed(limit: $limit, offset: $offset) {
      id
      content
      images
      likesCount
      commentsCount
      createdAt
      isLiked
      canEdit
      author {
        id
        username
        name
        avatar
      }
      comments(limit: 3) {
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
  }
`;

export const POST_QUERY = gql`
  query Post($id: ID!) {
    post(id: $id) {
      id
      content
      images
      likesCount
      commentsCount
      createdAt
      isLiked
      canEdit
      author {
        id
        username
        name
        avatar
      }
      comments(limit: 50) {
        id
        content
        likesCount
        createdAt
        isLiked
        author {
          id
          username
          name
          avatar
        }
        replies(limit: 10) {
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
    }
  }
`;

export const USER_POSTS_QUERY = gql`
  query UserPosts($username: String!, $limit: Int, $offset: Int) {
    userPosts(username: $username, limit: $limit, offset: $offset) {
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
    }
  }
`;
```

Create `lib/graphql-client/mutations.ts`:

```typescript
import { gql } from "graphql-request";

// ============================================
// POST MUTATIONS
// ============================================

export const CREATE_POST_MUTATION = gql`
  mutation CreatePost($content: String!, $images: [String!]) {
    createPost(content: $content, images: $images) {
      id
      content
      images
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

export const UPDATE_POST_MUTATION = gql`
  mutation UpdatePost($postId: ID!, $content: String!) {
    updatePost(postId: $postId, content: $content) {
      id
      content
      updatedAt
    }
  }
`;

export const DELETE_POST_MUTATION = gql`
  mutation DeletePost($postId: ID!) {
    deletePost(postId: $postId)
  }
`;

export const TOGGLE_LIKE_MUTATION = gql`
  mutation ToggleLike($postId: ID!) {
    toggleLike(postId: $postId)
  }
`;

// ============================================
// COMMENT MUTATIONS
// ============================================

export const CREATE_COMMENT_MUTATION = gql`
  mutation CreateComment($postId: ID!, $content: String!, $parentId: ID) {
    createComment(postId: $postId, content: $content, parentId: $parentId) {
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

export const DELETE_COMMENT_MUTATION = gql`
  mutation DeleteComment($commentId: ID!) {
    deleteComment(commentId: $commentId)
  }
`;

// ============================================
// USER MUTATIONS
// ============================================

export const UPDATE_PROFILE_MUTATION = gql`
  mutation UpdateProfile(
    $name: String
    $bio: String
    $avatar: String
    $coverImage: String
  ) {
    updateProfile(
      name: $name
      bio: $bio
      avatar: $avatar
      coverImage: $coverImage
    ) {
      id
      username
      name
      bio
      avatar
      coverImage
    }
  }
`;

export const TOGGLE_FOLLOW_MUTATION = gql`
  mutation ToggleFollow($userId: ID!) {
    toggleFollow(userId: $userId)
  }
`;
```

## 🎣 Step 4: Create TanStack Query Hooks

Create `hooks/use-posts.ts`:

```typescript
import {
  useQuery,
  useMutation,
  useQueryClient,
  useInfiniteQuery,
} from "@tanstack/react-query";
import { graphqlRequest } from "@/lib/graphql-client/client";
import {
  FEED_QUERY,
  POST_QUERY,
  USER_POSTS_QUERY,
} from "@/lib/graphql-client/queries";
import {
  CREATE_POST_MUTATION,
  UPDATE_POST_MUTATION,
  DELETE_POST_MUTATION,
  TOGGLE_LIKE_MUTATION,
} from "@/lib/graphql-client/mutations";

// ============================================
// QUERIES
// ============================================

export function useFeed() {
  return useInfiniteQuery({
    queryKey: ["feed"],
    queryFn: ({ pageParam = 0 }) =>
      graphqlRequest(FEED_QUERY, {
        limit: 10,
        offset: pageParam * 10,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      if (lastPage.feed.length < 10) return undefined;
      return pages.length;
    },
    staleTime: 30 * 1000, // 30 seconds
  });
}

export function usePost(postId: string) {
  return useQuery({
    queryKey: ["post", postId],
    queryFn: () => graphqlRequest(POST_QUERY, { id: postId }),
    enabled: !!postId,
  });
}

export function useUserPosts(username: string) {
  return useInfiniteQuery({
    queryKey: ["userPosts", username],
    queryFn: ({ pageParam = 0 }) =>
      graphqlRequest(USER_POSTS_QUERY, {
        username,
        limit: 10,
        offset: pageParam * 10,
      }),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      if (lastPage.userPosts.length < 10) return undefined;
      return pages.length;
    },
    enabled: !!username,
  });
}

// ============================================
// MUTATIONS
// ============================================

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: { content: string; images?: string[] }) =>
      graphqlRequest(CREATE_POST_MUTATION, variables),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useUpdatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: { postId: string; content: string }) =>
      graphqlRequest(UPDATE_POST_MUTATION, variables),
    onSuccess: (data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["post", variables.postId] });
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) =>
      graphqlRequest(DELETE_POST_MUTATION, { postId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) =>
      graphqlRequest(TOGGLE_LIKE_MUTATION, { postId }),
    onMutate: async (postId) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ["feed"] });

      const previousFeed = queryClient.getQueryData(["feed"]);

      queryClient.setQueryData(["feed"], (old: any) => {
        if (!old?.pages) return old;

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

      return { previousFeed };
    },
    onError: (err, postId, context) => {
      // Rollback on error
      queryClient.setQueryData(["feed"], context?.previousFeed);
    },
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}
```

Create `hooks/use-users.ts`:

```typescript
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { graphqlRequest } from "@/lib/graphql-client/client";
import {
  ME_QUERY,
  USER_QUERY,
  SEARCH_USERS_QUERY,
} from "@/lib/graphql-client/queries";
import {
  UPDATE_PROFILE_MUTATION,
  TOGGLE_FOLLOW_MUTATION,
} from "@/lib/graphql-client/mutations";

export function useMe() {
  return useQuery({
    queryKey: ["me"],
    queryFn: () => graphqlRequest(ME_QUERY),
    staleTime: 5 * 60 * 1000, // 5 minutes
  });
}

export function useUser(username: string) {
  return useQuery({
    queryKey: ["user", username],
    queryFn: () => graphqlRequest(USER_QUERY, { username }),
    enabled: !!username,
  });
}

export function useSearchUsers(query: string) {
  return useQuery({
    queryKey: ["searchUsers", query],
    queryFn: () => graphqlRequest(SEARCH_USERS_QUERY, { query, limit: 20 }),
    enabled: query.length > 0,
  });
}

export function useUpdateProfile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (variables: {
      name?: string;
      bio?: string;
      avatar?: string;
      coverImage?: string;
    }) => graphqlRequest(UPDATE_PROFILE_MUTATION, variables),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["me"] });
    },
  });
}

export function useToggleFollow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (userId: string) =>
      graphqlRequest(TOGGLE_FOLLOW_MUTATION, { userId }),
    onSuccess: (data, userId) => {
      queryClient.invalidateQueries({ queryKey: ["user"] });
    },
  });
}
```

## 🎨 Step 5: Setup Providers

Update `app/providers.tsx`:

```typescript
"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { useState } from "react";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 60 * 1000, // 1 minute
            gcTime: 5 * 60 * 1000, // 5 minutes
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  return (
    <QueryClientProvider client={queryClient}>
      {children}
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
```

## 🚀 Step 6: Use in Components

Example: Feed component

```typescript
"use client";

import { useFeed, useToggleLike } from "@/hooks/use-posts";
import { PostCard } from "@/components/posts/post-card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";

export function Feed() {
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, isLoading } = useFeed();
  const toggleLike = useToggleLike();

  if (isLoading) {
    return <div className="flex justify-center p-8"><Loader2 className="animate-spin" /></div>;
  }

  const posts = data?.pages.flatMap((page) => page.feed) || [];

  return (
    <div className="space-y-4">
      {posts.map((post) => (
        <PostCard
          key={post.id}
          post={post}
          onLike={() => toggleLike.mutate(post.id)}
        />
      ))}

      {hasNextPage && (
        <Button
          onClick={() => fetchNextPage()}
          disabled={isFetchingNextPage}
          variant="outline"
          className="w-full"
        >
          {isFetchingNextPage ? "Loading..." : "Load More"}
        </Button>
      )}
    </div>
  );
}
```

## ✅ Benefits of This Setup

✅ **Type-safe**: TypeScript all the way  
✅ **Optimistic updates**: Instant UI feedback  
✅ **Smart caching**: Automatic cache management  
✅ **Infinite scroll**: Built-in pagination  
✅ **DevTools**: Debug queries easily  
✅ **Small bundle**: Only ~13kb

---

**Continue to:** [Chapter 9: Caching Strategies](./09-caching.md)
