# Chapter 5: Building Social Media Features

## 🎯 What We'll Build

In this chapter, we'll create:

- ✅ Feed page with infinite scroll
- ✅ User profile pages
- ✅ Follow/unfollow functionality
- ✅ Notifications system
- ✅ Search functionality
- ✅ Image uploads

## 📱 Step 1: Feed Page

Create `app/(main)/feed/page.tsx`:

```typescript
import { getFeed } from "@/app/actions/posts";
import { FeedClient } from "./feed-client";
import { CreatePostForm } from "@/components/posts/create-post-form";

export default async function FeedPage() {
  const initialData = await getFeed(0, 10);

  return (
    <div className="mx-auto max-w-2xl space-y-6 p-6">
      <h1 className="text-3xl font-bold">Home</h1>

      <CreatePostForm />

      <FeedClient initialData={initialData.data || []} />
    </div>
  );
}
```

Create `app/(main)/feed/feed-client.tsx`:

```typescript
"use client";

import { useInfiniteQuery } from "@/tanstack/react-query";
import { getFeed } from "@/app/actions/posts";
import { PostCard } from "@/components/posts/post-card";
import { Button } from "@/components/ui/button";
import { Loader2 } from "lucide-react";
import type { PostWithAuthor } from "@/lib/db/types";

interface FeedClientProps {
  initialData: PostWithAuthor[];
}

export function FeedClient({ initialData }: FeedClientProps) {
  const {
    data,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
  } = useInfiniteQuery({
    queryKey: ["feed"],
    queryFn: ({ pageParam = 0 }) => getFeed(pageParam),
    initialPageParam: 0,
    getNextPageParam: (lastPage, pages) => {
      if (!lastPage.data || lastPage.data.length < 10) return undefined;
      return pages.length;
    },
    initialData: {
      pages: [{ success: true, data: initialData }],
      pageParams: [0],
    },
  });

  const posts = data?.pages.flatMap((page) => page.data || []) || [];

  return (
    <div className="space-y-4">
      {posts.length === 0 ? (
        <div className="text-center py-12 text-gray-500">
          <p>No posts yet. Follow some users to see their posts!</p>
        </div>
      ) : (
        <>
          {posts.map((post) => (
            <PostCard key={post.id} post={post} />
          ))}

          {hasNextPage && (
            <Button
              onClick={() => fetchNextPage()}
              disabled={isFetchingNextPage}
              variant="outline"
              className="w-full"
            >
              {isFetchingNextPage ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Loading...
                </>
              ) : (
                "Load More"
              )}
            </Button>
          )}
        </>
      )}
    </div>
  );
}
```

## 👤 Step 2: Profile Page

Create `app/(main)/profile/[username]/page.tsx`:

```typescript
import { getProfile, getUserPosts } from "@/app/actions/users";
import { ProfileHeader } from "@/components/profile/profile-header";
import { ProfilePosts } from "@/components/profile/profile-posts";
import { notFound } from "next/navigation";

interface ProfilePageProps {
  params: { username: string };
}

export default async function ProfilePage({ params }: ProfilePageProps) {
  const [profileResult, postsResult] = await Promise.all([
    getProfile(params.username),
    getUserPosts(params.username, 0, 10),
  ]);

  if (!profileResult.success || !profileResult.data) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-4xl">
      <ProfileHeader profile={profileResult.data} />
      <ProfilePosts
        initialPosts={postsResult.data || []}
        userId={profileResult.data.id}
      />
    </div>
  );
}
```

Create `components/profile/profile-header.tsx`:

```typescript
"use client";

import { useState } from "react";
import { useToggleFollow } from "@/hooks/use-users";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Calendar, MapPin } from "lucide-react";
import { formatDate } from "@/lib/utils";
import type { UserWithStats } from "@/lib/db/types";

interface ProfileHeaderProps {
  profile: UserWithStats;
}

export function ProfileHeader({ profile }: ProfileHeaderProps) {
  const [isFollowing, setIsFollowing] = useState(profile.isFollowing);
  const toggleFollow = useToggleFollow();

  async function handleFollow() {
    const result = await toggleFollow.mutateAsync({ userId: profile.id });
    if (result.success) {
      setIsFollowing(result.isFollowing);
    }
  }

  return (
    <div className="space-y-4">
      {/* Cover Image */}
      <div className="h-48 bg-gradient-to-r from-blue-500 to-purple-500 rounded-lg">
        {profile.coverImage && (
          <img
            src={profile.coverImage}
            alt="Cover"
            className="h-full w-full object-cover rounded-lg"
          />
        )}
      </div>

      {/* Profile Info */}
      <div className="px-6 -mt-16">
        <div className="flex items-end justify-between">
          <Avatar className="h-32 w-32 border-4 border-white">
            <AvatarImage src={profile.avatar || undefined} />
            <AvatarFallback className="text-3xl">
              {profile.name[0]}
            </AvatarFallback>
          </Avatar>

          <Button
            onClick={handleFollow}
            variant={isFollowing ? "outline" : "default"}
            disabled={toggleFollow.isPending}
          >
            {isFollowing ? "Unfollow" : "Follow"}
          </Button>
        </div>

        <div className="mt-4 space-y-2">
          <h1 className="text-2xl font-bold">{profile.name}</h1>
          <p className="text-gray-500">@{profile.username}</p>

          {profile.bio && <p className="mt-2">{profile.bio}</p>}

          <div className="flex items-center gap-4 text-sm text-gray-500">
            <div className="flex items-center gap-1">
              <Calendar className="h-4 w-4" />
              Joined {formatDate(profile.createdAt)}
            </div>
          </div>

          <div className="flex gap-6 text-sm">
            <div>
              <span className="font-bold">{profile.followingCount}</span>{" "}
              <span className="text-gray-500">Following</span>
            </div>
            <div>
              <span className="font-bold">{profile.followersCount}</span>{" "}
              <span className="text-gray-500">Followers</span>
            </div>
            <div>
              <span className="font-bold">{profile.postsCount}</span>{" "}
              <span className="text-gray-500">Posts</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
```

## 🖼️ Step 3: Image Upload with Uploadthing

### Setup Uploadthing

```bash
npm install uploadthing @uploadthing/react
```

Create `app/api/uploadthing/core.ts`:

```typescript
import { createUploadthing, type FileRouter } from "uploadthing/next";
import { getCurrentUser } from "@/lib/auth/server";

const f = createUploadthing();

export const ourFileRouter = {
  imageUploader: f({ image: { maxFileSize: "4MB", maxFileCount: 4 } })
    .middleware(async () => {
      const user = await getCurrentUser();
      if (!user) throw new Error("Unauthorized");
      return { userId: user.id };
    })
    .onUploadComplete(async ({ metadata, file }) => {
      console.log("Upload complete for userId:", metadata.userId);
      console.log("file url", file.url);
      return { uploadedBy: metadata.userId, url: file.url };
    }),
} satisfies FileRouter;

export type OurFileRouter = typeof ourFileRouter;
```

Create `app/api/uploadthing/route.ts`:

```typescript
import { createRouteHandler } from "uploadthing/next";
import { ourFileRouter } from "./core";

export const { GET, POST } = createRouteHandler({
  router: ourFileRouter,
});
```

Create `lib/uploadthing.ts`:

```typescript
import { generateReactHelpers } from "@uploadthing/react";
import type { OurFileRouter } from "@/app/api/uploadthing/core";

export const { useUploadThing, uploadFiles } =
  generateReactHelpers<OurFileRouter>();
```

Update `components/posts/create-post-form.tsx` to include image upload:

```typescript
"use client";

import { useState } from "react";
import { useCreatePost } from "@/hooks/use-posts";
import { useUploadThing } from "@/lib/uploadthing";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ImagePlus, X, Loader2 } from "lucide-react";

export function CreatePostForm() {
  const [content, setContent] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [uploading, setUploading] = useState(false);

  const createPost = useCreatePost();
  const { startUpload } = useUploadThing("imageUploader");

  async function handleImageUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setUploading(true);
    try {
      const uploaded = await startUpload(files);
      if (uploaded) {
        setImages((prev) => [...prev, ...uploaded.map((f) => f.url)]);
      }
    } catch (error) {
      console.error("Upload failed:", error);
    } finally {
      setUploading(false);
    }
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;

    const result = await createPost.mutateAsync({ content, images });
    if (result.success) {
      setContent("");
      setImages([]);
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

      {/* Image Previews */}
      {images.length > 0 && (
        <div className="grid grid-cols-2 gap-2">
          {images.map((url, i) => (
            <div key={i} className="relative">
              <img
                src={url}
                alt={`Upload ${i + 1}`}
                className="rounded-lg object-cover w-full h-32"
              />
              <button
                type="button"
                onClick={() => setImages((prev) => prev.filter((_, idx) => idx !== i))}
                className="absolute top-2 right-2 rounded-full bg-black/50 p-1"
              >
                <X className="h-4 w-4 text-white" />
              </button>
            </div>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={uploading || images.length >= 4}
            onClick={() => document.getElementById("image-upload")?.click()}
          >
            {uploading ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : (
              <ImagePlus className="mr-2 h-4 w-4" />
            )}
            Add Images
          </Button>
          <input
            id="image-upload"
            type="file"
            accept="image/*"
            multiple
            className="hidden"
            onChange={handleImageUpload}
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-sm text-gray-500">{content.length}/500</span>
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

## 🔔 Step 4: Notifications

Create `app/actions/notifications.ts`:

```typescript
"use server";

import { db } from "@/lib/db";
import { notifications } from "@/lib/db/schema";
import { requireAuth } from "@/lib/auth/server";
import { eq, desc } from "drizzle-orm";

export async function getNotifications() {
  try {
    const user = await requireAuth();

    const userNotifications = await db.query.notifications.findMany({
      where: eq(notifications.userId, user.id),
      with: {
        actor: {
          columns: {
            id: true,
            username: true,
            name: true,
            avatar: true,
          },
        },
        post: true,
      },
      orderBy: [desc(notifications.createdAt)],
      limit: 50,
    });

    return { success: true, data: userNotifications };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}

export async function markNotificationAsRead(notificationId: string) {
  try {
    const user = await requireAuth();

    await db
      .update(notifications)
      .set({ read: true })
      .where(eq(notifications.id, notificationId));

    return { success: true };
  } catch (error: any) {
    return { success: false, error: error.message };
  }
}
```

## 🎨 Step 5: Layout with Navigation

Create `app/(main)/layout.tsx`:

```typescript
import { getCurrentUser } from "@/lib/auth/server";
import { redirect } from "next/navigation";
import { MainNav } from "@/components/layout/main-nav";

export default async function MainLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return (
    <div className="min-h-screen">
      <MainNav user={user} />
      <main className="container mx-auto py-6">{children}</main>
    </div>
  );
}
```

Create `components/layout/main-nav.tsx`:

```typescript
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "@/lib/auth/client";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Home, Search, Bell, User, LogOut } from "lucide-react";
import { cn } from "@/lib/utils";

export function MainNav({ user }: { user: any }) {
  const pathname = usePathname();

  const links = [
    { href: "/feed", label: "Home", icon: Home },
    { href: "/search", label: "Search", icon: Search },
    { href: "/notifications", label: "Notifications", icon: Bell },
    { href: `/profile/${user.username}`, label: "Profile", icon: User },
  ];

  return (
    <nav className="border-b">
      <div className="container mx-auto flex items-center justify-between py-4">
        <div className="flex items-center gap-8">
          <Link href="/feed" className="text-2xl font-bold">
            Social
          </Link>

          <div className="flex gap-4">
            {links.map((link) => {
              const Icon = link.icon;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={cn(
                    "flex items-center gap-2 px-4 py-2 rounded-lg transition-colors",
                    pathname === link.href
                      ? "bg-primary text-primary-foreground"
                      : "hover:bg-gray-100"
                  )}
                >
                  <Icon className="h-5 w-5" />
                  <span className="hidden md:inline">{link.label}</span>
                </Link>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-4">
          <Avatar>
            <AvatarImage src={user.avatar || undefined} />
            <AvatarFallback>{user.name[0]}</AvatarFallback>
          </Avatar>

          <Button variant="ghost" size="sm" onClick={() => signOut()}>
            <LogOut className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </nav>
  );
}
```

## ✅ Summary

You now have a fully functional social media app with:

- ✅ User authentication
- ✅ Create, like, comment on posts
- ✅ Follow/unfollow users
- ✅ Image uploads
- ✅ Notifications
- ✅ Infinite scroll feed
- ✅ User profiles

## 📚 What's Next?

In the next chapter, we'll cover advanced topics like:

- Real-time updates with WebSockets
- Performance optimization
- Caching strategies
- Search functionality

---

**Continue to:** [Chapter 6: Advanced Topics](./06-advanced-topics.md)
