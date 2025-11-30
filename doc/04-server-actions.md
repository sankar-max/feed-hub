# Chapter 4: Server Actions & TanStack Query

## 🎯 Server Actions vs GraphQL - Why Server Actions Win

For Next.js applications, **Server Actions + TanStack Query** is superior to GraphQL:

| Feature           | Server Actions + TanStack Query | GraphQL                 |
| ----------------- | ------------------------------- | ----------------------- |
| Setup Complexity  | ⭐⭐⭐⭐⭐ Simple               | ⭐⭐ Complex            |
| TypeScript        | ⭐⭐⭐⭐⭐ Native               | ⭐⭐⭐ Requires codegen |
| Bundle Size       | ⭐⭐⭐⭐⭐ Minimal              | ⭐⭐ Larger             |
| Caching           | ⭐⭐⭐⭐⭐ TanStack Query       | ⭐⭐⭐⭐ Apollo Cache   |
| Learning Curve    | ⭐⭐⭐⭐⭐ Easy                 | ⭐⭐ Steep              |
| Server Components | ⭐⭐⭐⭐⭐ Native               | ⭐⭐ Workarounds        |

## 🏗️ Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                     Client Component                     │
│  ┌────────────────────────────────────────────────────┐ │
│  │         TanStack Query (useMutation/useQuery)      │ │
│  └────────────────┬───────────────────────────────────┘ │
└───────────────────┼─────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│                   Server Actions                         │
│  ┌────────────────────────────────────────────────────┐ │
│  │  1. Validate input (Zod)                           │ │
│  │  2. Check authentication                           │ │
│  │  3. Perform database operations (Drizzle)          │ │
│  │  4. Return typed response                          │ │
│  └────────────────────────────────────────────────────┘ │
└─────────────────────────────────────────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────┐
│                  NeonDB (PostgreSQL)                     │
└─────────────────────────────────────────────────────────┘
```

## 📝 Step 1: Create Validation Schemas

Create `lib/validations/post.ts`:

```typescript
import { z } from "zod";

export const createPostSchema = z.object({
  content: z.string().min(1, "Post cannot be empty").max(500, "Post too long"),
  images: z.array(z.string().url()).max(4, "Maximum 4 images").optional(),
});

export const updatePostSchema = z.object({
  postId: z.string().uuid(),
  content: z.string().min(1).max(500),
});

export const deletePostSchema = z.object({
  postId: z.string().uuid(),
});

export const likePostSchema = z.object({
  postId: z.string().uuid(),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
```

Create `lib/validations/comment.ts`:

```typescript
import { z } from "zod";

export const createCommentSchema = z.object({
  postId: z.string().uuid(),
  content: z.string().min(1, "Comment cannot be empty").max(300),
  parentId: z.string().uuid().optional(),
});

export const deleteCommentSchema = z.object({
  commentId: z.string().uuid(),
});

export type CreateCommentInput = z.infer<typeof createCommentSchema>;
```

Create `lib/validations/user.ts`:

```typescript
import { z } from "zod";

export const updateProfileSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  bio: z.string().max(160).optional(),
  avatar: z.string().url().optional(),
  coverImage: z.string().url().optional(),
});

export const followUserSchema = z.object({
  userId: z.string().uuid(),
});

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
```

## 🚀 Step 2: Create Server Actions

### Post Actions

Create `app/actions/posts.ts`:

```typescript
"use server";

import { db } from "@/lib/db";
import { posts, likes, comments } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { eq, desc, and, sql } from "drizzle-orm";
import {
  createPostSchema,
  updatePostSchema,
  deletePostSchema,
  likePostSchema,
} from "@/lib/validations/post";

// ============================================
// CREATE POST
// ============================================
export async function createPost(input: unknown) {
  try {
    const user = await requireAuth();
    const validated = createPostSchema.parse(input);

    const [post] = await db
      .insert(posts)
      .values({
        userId: user.id,
        content: validated.content,
        images: validated.images || [],
      })
      .returning();

    revalidatePath("/feed");
    return { success: true, data: post };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ============================================
// GET FEED (Posts from followed users)
// ============================================
export async function getFeed(page = 0, limit = 10) {
  try {
    const user = await requireAuth();

    const feedPosts = await db.query.posts.findMany({
      where: (posts, { inArray, eq }) =>
        inArray(
          posts.userId,
          db
            .select({ userId: sql`following_id` })
            .from(sql`follows`)
            .where(eq(sql`follower_id`, user.id)),
        ),
      with: {
        author: {
          columns: {
            id: true,
            username: true,
            name: true,
            avatar: true,
          },
        },
        likes: {
          columns: { userId: true },
        },
        comments: {
          limit: 3,
          orderBy: (comments, { desc }) => [desc(comments.createdAt)],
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
        },
      },
      orderBy: [desc(posts.createdAt)],
      limit,
      offset: page * limit,
    });

    // Add isLiked flag
    const postsWithLikeStatus = feedPosts.map((post) => ({
      ...post,
      isLiked: post.likes.some((like) => like.userId === user.id),
    }));

    return { success: true, data: postsWithLikeStatus };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ============================================
// GET USER POSTS
// ============================================
export async function getUserPosts(userId: string, page = 0, limit = 10) {
  try {
    const currentUser = await requireAuth();

    const userPosts = await db.query.posts.findMany({
      where: eq(posts.userId, userId),
      with: {
        author: {
          columns: {
            id: true,
            username: true,
            name: true,
            avatar: true,
          },
        },
        likes: {
          columns: { userId: true },
        },
        comments: {
          limit: 3,
          orderBy: (comments, { desc }) => [desc(comments.createdAt)],
        },
      },
      orderBy: [desc(posts.createdAt)],
      limit,
      offset: page * limit,
    });

    const postsWithLikeStatus = userPosts.map((post) => ({
      ...post,
      isLiked: post.likes.some((like) => like.userId === currentUser.id),
    }));

    return { success: true, data: postsWithLikeStatus };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ============================================
// LIKE/UNLIKE POST
// ============================================
export async function toggleLike(input: unknown) {
  try {
    const user = await requireAuth();
    const { postId } = likePostSchema.parse(input);

    // Check if already liked
    const existingLike = await db.query.likes.findFirst({
      where: and(eq(likes.postId, postId), eq(likes.userId, user.id)),
    });

    if (existingLike) {
      // Unlike
      await db.delete(likes).where(eq(likes.id, existingLike.id));

      // Decrement likes count
      await db
        .update(posts)
        .set({ likesCount: sql`${posts.likesCount} - 1` })
        .where(eq(posts.id, postId));
    } else {
      // Like
      await db.insert(likes).values({
        postId,
        userId: user.id,
      });

      // Increment likes count
      await db
        .update(posts)
        .set({ likesCount: sql`${posts.likesCount} + 1` })
        .where(eq(posts.id, postId));
    }

    revalidatePath("/feed");
    return { success: true, isLiked: !existingLike };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

// ============================================
// DELETE POST
// ============================================
export async function deletePost(input: unknown) {
  try {
    const user = await requireAuth();
    const { postId } = deletePostSchema.parse(input);

    // Verify ownership
    const post = await db.query.posts.findFirst({
      where: eq(posts.id, postId),
    });

    if (!post || post.userId !== user.id) {
      return { success: false, error: "Unauthorized" };
    }

    await db.delete(posts).where(eq(posts.id, postId));

    revalidatePath("/feed");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
```

### Comment Actions

Create `app/actions/comments.ts`:

```typescript
"use server";

import { db } from "@/lib/db";
import { comments, posts } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { eq, sql } from "drizzle-orm";
import {
  createCommentSchema,
  deleteCommentSchema,
} from "@/lib/validations/comment";

export async function createComment(input: unknown) {
  try {
    const user = await requireAuth();
    const validated = createCommentSchema.parse(input);

    const [comment] = await db
      .insert(comments)
      .values({
        userId: user.id,
        postId: validated.postId,
        content: validated.content,
        parentId: validated.parentId,
      })
      .returning();

    // Increment comments count
    await db
      .update(posts)
      .set({ commentsCount: sql`${posts.commentsCount} + 1` })
      .where(eq(posts.id, validated.postId));

    revalidatePath("/feed");
    return { success: true, data: comment };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function deleteComment(input: unknown) {
  try {
    const user = await requireAuth();
    const { commentId } = deleteCommentSchema.parse(input);

    const comment = await db.query.comments.findFirst({
      where: eq(comments.id, commentId),
    });

    if (!comment || comment.userId !== user.id) {
      return { success: false, error: "Unauthorized" };
    }

    await db.delete(comments).where(eq(comments.id, commentId));

    // Decrement comments count
    await db
      .update(posts)
      .set({ commentsCount: sql`${posts.commentsCount} - 1` })
      .where(eq(posts.id, comment.postId));

    revalidatePath("/feed");
    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
```

### User Actions

Create `app/actions/users.ts`:

```typescript
"use server";

import { db } from "@/lib/db";
import { users, follows } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { revalidatePath } from "next/cache";
import { eq, and, sql } from "drizzle-orm";
import { updateProfileSchema, followUserSchema } from "@/lib/validations/user";

export async function updateProfile(input: unknown) {
  try {
    const user = await requireAuth();
    const validated = updateProfileSchema.parse(input);

    const [updated] = await db
      .update(users)
      .set({
        ...validated,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    revalidatePath(`/profile/${user.username}`);
    return { success: true, data: updated };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function toggleFollow(input: unknown) {
  try {
    const user = await requireAuth();
    const { userId } = followUserSchema.parse(input);

    if (userId === user.id) {
      return { success: false, error: "Cannot follow yourself" };
    }

    const existingFollow = await db.query.follows.findFirst({
      where: and(
        eq(follows.followerId, user.id),
        eq(follows.followingId, userId),
      ),
    });

    if (existingFollow) {
      // Unfollow
      await db.delete(follows).where(eq(follows.id, existingFollow.id));
    } else {
      // Follow
      await db.insert(follows).values({
        followerId: user.id,
        followingId: userId,
      });
    }

    revalidatePath(`/profile/${userId}`);
    return { success: true, isFollowing: !existingFollow };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function getProfile(username: string) {
  try {
    const currentUser = await requireAuth();

    const profile = await db.query.users.findFirst({
      where: eq(users.username, username),
      columns: {
        id: true,
        username: true,
        name: true,
        bio: true,
        avatar: true,
        coverImage: true,
        createdAt: true,
      },
    });

    if (!profile) {
      return { success: false, error: "User not found" };
    }

    // Get stats
    const [followersCount, followingCount, postsCount] = await Promise.all([
      db
        .select({ count: sql<number>`count(*)` })
        .from(follows)
        .where(eq(follows.followingId, profile.id)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(follows)
        .where(eq(follows.followerId, profile.id)),
      db
        .select({ count: sql<number>`count(*)` })
        .from(sql`posts`)
        .where(eq(sql`user_id`, profile.id)),
    ]);

    // Check if current user follows this profile
    const isFollowing = await db.query.follows.findFirst({
      where: and(
        eq(follows.followerId, currentUser.id),
        eq(follows.followingId, profile.id),
      ),
    });

    return {
      success: true,
      data: {
        ...profile,
        followersCount: Number(followersCount[0].count),
        followingCount: Number(followingCount[0].count),
        postsCount: Number(postsCount[0].count),
        isFollowing: !!isFollowing,
      },
    };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
```

## 🎣 Step 3: TanStack Query Hooks

Create `hooks/use-posts.ts`:

```typescript
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createPost,
  getFeed,
  toggleLike,
  deletePost,
} from "@/app/actions/posts";
import type { CreatePostInput } from "@/lib/validations/post";

export function useFeed(page = 0) {
  return useQuery({
    queryKey: ["feed", page],
    queryFn: () => getFeed(page),
  });
}

export function useCreatePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: CreatePostInput) => createPost(input),
    onSuccess: () => {
      // Invalidate feed to show new post
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}

export function useToggleLike() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => toggleLike({ postId }),
    onMutate: async (postId) => {
      // Optimistic update
      await queryClient.cancelQueries({ queryKey: ["feed"] });

      const previousFeed = queryClient.getQueryData(["feed", 0]);

      queryClient.setQueryData(["feed", 0], (old: any) => {
        if (!old?.data) return old;

        return {
          ...old,
          data: old.data.map((post: any) =>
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
        };
      });

      return { previousFeed };
    },
    onError: (err, postId, context) => {
      // Rollback on error
      queryClient.setQueryData(["feed", 0], context?.previousFeed);
    },
  });
}

export function useDeletePost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (postId: string) => deletePost({ postId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["feed"] });
    },
  });
}
```

## 🎨 Step 4: Create Post Components

Create `components/posts/create-post-form.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useCreatePost } from "@/hooks/use-posts";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ImagePlus, Loader2 } from "lucide-react";

export function CreatePostForm() {
  const [content, setContent] = useState("");
  const createPost = useCreatePost();

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    if (!content.trim()) return;

    const result = await createPost.mutateAsync({ content });

    if (result.success) {
      setContent("");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 rounded-lg border p-4">
      <Textarea
        placeholder="What's on your mind?"
        value={content}
        onChange={(e) => setContent(e.target.value)}
        className="min-h-[100px] resize-none"
        maxLength={500}
      />

      <div className="flex items-center justify-between">
        <Button type="button" variant="ghost" size="sm">
          <ImagePlus className="mr-2 h-4 w-4" />
          Add Images
        </Button>

        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">
            {content.length}/500
          </span>
          <Button
            type="submit"
            disabled={!content.trim() || createPost.isPending}
          >
            {createPost.isPending && (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            )}
            Post
          </Button>
        </div>
      </div>
    </form>
  );
}
```

Create `components/posts/post-card.tsx`:

```typescript
"use client";

import { useToggleLike } from "@/hooks/use-posts";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Heart, MessageCircle, Share } from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import type { PostWithAuthor } from "@/lib/db/types";

interface PostCardProps {
  post: PostWithAuthor;
}

export function PostCard({ post }: PostCardProps) {
  const toggleLike = useToggleLike();

  return (
    <div className="rounded-lg border p-4 space-y-4">
      {/* Author */}
      <div className="flex items-center gap-3">
        <Avatar>
          <AvatarImage src={post.author.avatar || undefined} />
          <AvatarFallback>{post.author.name[0]}</AvatarFallback>
        </Avatar>
        <div>
          <p className="font-semibold">{post.author.name}</p>
          <p className="text-sm text-gray-500">
            @{post.author.username} · {formatRelativeTime(post.createdAt)}
          </p>
        </div>
      </div>

      {/* Content */}
      <p className="whitespace-pre-wrap">{post.content}</p>

      {/* Actions */}
      <div className="flex items-center gap-4 pt-2">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => toggleLike.mutate(post.id)}
          className={post.isLiked ? "text-red-500" : ""}
        >
          <Heart
            className="mr-2 h-4 w-4"
            fill={post.isLiked ? "currentColor" : "none"}
          />
          {post.likesCount}
        </Button>

        <Button variant="ghost" size="sm">
          <MessageCircle className="mr-2 h-4 w-4" />
          {post.commentsCount}
        </Button>

        <Button variant="ghost" size="sm">
          <Share className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );
}
```

## 📚 What's Next?

In the next chapter, we'll build:

- Complete social media features
- Feed page
- Profile pages
- Notifications
- Search

---

**Continue to:** [Chapter 5: Social Media Features](./05-social-features.md)
