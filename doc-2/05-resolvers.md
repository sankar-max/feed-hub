# Chapter 5: GraphQL Resolvers - Queries & Mutations

## 🔍 Creating Queries

Create `lib/graphql/queries/users.ts`:

```typescript
import { builder } from "../builder";
import { users } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { UserType } from "../types/user";

builder.queryFields((t) => ({
  // Get current user
  me: t.field({
    type: UserType,
    nullable: true,
    description: "Get the currently authenticated user",
    resolve: (root, args, ctx) => {
      return ctx.user;
    },
  }),

  // Get user by username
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

  // Search users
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
          sql`to_tsvector('english', ${users.name} || ' ' || ${users.username}) @@ plainto_tsquery('english', ${args.query})`,
        )
        .limit(args.limit);
    },
  }),
}));
```

Create `lib/graphql/queries/posts.ts`:

```typescript
import { builder } from "../builder";
import { posts, follows } from "@/lib/db/schema";
import { eq, desc, inArray, sql } from "drizzle-orm";
import { PostType } from "../types/post";
import { requireAuth } from "../context";

builder.queryFields((t) => ({
  // Get feed (posts from followed users)
  feed: t.field({
    type: [PostType],
    args: {
      limit: t.arg.int({ defaultValue: 10 }),
      offset: t.arg.int({ defaultValue: 0 }),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      // Get IDs of users being followed
      const followedUsers = await ctx.db
        .select({ userId: follows.followingId })
        .from(follows)
        .where(eq(follows.followerId, userId));

      const followedUserIds = followedUsers.map((f) => f.userId);

      // Include own posts
      followedUserIds.push(userId);

      return await ctx.db.query.posts.findMany({
        where: inArray(posts.userId, followedUserIds),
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

  // Get user's posts
  userPosts: t.field({
    type: [PostType],
    args: {
      username: t.arg.string({ required: true }),
      limit: t.arg.int({ defaultValue: 10 }),
      offset: t.arg.int({ defaultValue: 0 }),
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
        offset: args.offset,
      });
    },
  }),
}));
```

## ✏️ Creating Mutations

Create `lib/graphql/mutations/posts.ts`:

```typescript
import { builder } from "../builder";
import { posts, likes } from "@/lib/db/schema";
import { eq, and, sql } from "drizzle-orm";
import { PostType } from "../types/post";
import { requireAuth } from "../context";
import { createPostSchema } from "@/lib/validations/post";

builder.mutationFields((t) => ({
  // Create post
  createPost: t.field({
    type: PostType,
    args: {
      content: t.arg.string({ required: true }),
      images: t.arg.stringList(),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      // Validate input
      const validated = createPostSchema.parse({
        content: args.content,
        images: args.images || [],
      });

      const [post] = await ctx.db
        .insert(posts)
        .values({
          userId,
          content: validated.content,
          images: validated.images,
        })
        .returning();

      return post;
    },
  }),

  // Update post
  updatePost: t.field({
    type: PostType,
    args: {
      postId: t.arg.id({ required: true }),
      content: t.arg.string({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      // Check ownership
      const post = await ctx.db.query.posts.findFirst({
        where: eq(posts.id, args.postId),
      });

      if (!post || post.userId !== userId) {
        throw new Error("Unauthorized");
      }

      const [updated] = await ctx.db
        .update(posts)
        .set({
          content: args.content,
          updatedAt: new Date(),
        })
        .where(eq(posts.id, args.postId))
        .returning();

      return updated;
    },
  }),

  // Delete post
  deletePost: t.field({
    type: "Boolean",
    args: {
      postId: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      const post = await ctx.db.query.posts.findFirst({
        where: eq(posts.id, args.postId),
      });

      if (!post || post.userId !== userId) {
        throw new Error("Unauthorized");
      }

      await ctx.db.delete(posts).where(eq(posts.id, args.postId));
      return true;
    },
  }),

  // Toggle like
  toggleLike: t.field({
    type: "Boolean",
    description: "Returns true if liked, false if unliked",
    args: {
      postId: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      const existingLike = await ctx.db.query.likes.findFirst({
        where: and(eq(likes.postId, args.postId), eq(likes.userId, userId)),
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
          userId,
        });
        await ctx.db
          .update(posts)
          .set({ likesCount: sql`${posts.likesCount} + 1` })
          .where(eq(posts.id, args.postId));
        return true;
      }
    },
  }),
}));
```

Create `lib/graphql/mutations/comments.ts`:

```typescript
import { builder } from "../builder";
import { comments, posts } from "@/lib/db/schema";
import { eq, sql } from "drizzle-orm";
import { CommentType } from "../types/comment";
import { requireAuth } from "../context";

builder.mutationFields((t) => ({
  createComment: t.field({
    type: CommentType,
    args: {
      postId: t.arg.id({ required: true }),
      content: t.arg.string({ required: true }),
      parentId: t.arg.id(),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      const [comment] = await ctx.db
        .insert(comments)
        .values({
          userId,
          postId: args.postId,
          content: args.content,
          parentId: args.parentId || null,
        })
        .returning();

      // Increment comment count
      await ctx.db
        .update(posts)
        .set({ commentsCount: sql`${posts.commentsCount} + 1` })
        .where(eq(posts.id, args.postId));

      return comment;
    },
  }),

  deleteComment: t.field({
    type: "Boolean",
    args: {
      commentId: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      const comment = await ctx.db.query.comments.findFirst({
        where: eq(comments.id, args.commentId),
      });

      if (!comment || comment.userId !== userId) {
        throw new Error("Unauthorized");
      }

      await ctx.db.delete(comments).where(eq(comments.id, args.commentId));

      // Decrement comment count
      await ctx.db
        .update(posts)
        .set({ commentsCount: sql`${posts.commentsCount} - 1` })
        .where(eq(posts.id, comment.postId));

      return true;
    },
  }),
}));
```

Create `lib/graphql/mutations/users.ts`:

```typescript
import { builder } from "../builder";
import { users, follows } from "@/lib/db/schema";
import { eq, and } from "drizzle-orm";
import { UserType } from "../types/user";
import { requireAuth } from "../context";

builder.mutationFields((t) => ({
  updateProfile: t.field({
    type: UserType,
    args: {
      name: t.arg.string(),
      bio: t.arg.string(),
      avatar: t.arg.string(),
      coverImage: t.arg.string(),
    },
    resolve: async (root, args, ctx) => {
      const { userId } = requireAuth(ctx);

      const updateData: any = { updatedAt: new Date() };
      if (args.name) updateData.name = args.name;
      if (args.bio !== undefined) updateData.bio = args.bio;
      if (args.avatar) updateData.avatar = args.avatar;
      if (args.coverImage) updateData.coverImage = args.coverImage;

      const [updated] = await ctx.db
        .update(users)
        .set(updateData)
        .where(eq(users.id, userId))
        .returning();

      return updated;
    },
  }),

  toggleFollow: t.field({
    type: "Boolean",
    description: "Returns true if now following, false if unfollowed",
    args: {
      userId: t.arg.id({ required: true }),
    },
    resolve: async (root, args, ctx) => {
      const { userId: currentUserId } = requireAuth(ctx);

      if (currentUserId === args.userId) {
        throw new Error("Cannot follow yourself");
      }

      const existingFollow = await ctx.db.query.follows.findFirst({
        where: and(
          eq(follows.followerId, currentUserId),
          eq(follows.followingId, args.userId),
        ),
      });

      if (existingFollow) {
        // Unfollow
        await ctx.db.delete(follows).where(eq(follows.id, existingFollow.id));
        return false;
      } else {
        // Follow
        await ctx.db.insert(follows).values({
          followerId: currentUserId,
          followingId: args.userId,
        });
        return true;
      }
    },
  }),
}));
```

## ✅ Test Your Resolvers

Visit `http://localhost:3000/api/graphql` and try:

```graphql
# Get current user
query {
  me {
    id
    username
    name
  }
}

# Create a post
mutation {
  createPost(content: "Hello GraphQL!") {
    id
    content
    author {
      username
    }
  }
}

# Get feed
query {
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

---

**Continue to:** [Chapter 6: TanStack Query Client Setup](./06-client-setup.md)
