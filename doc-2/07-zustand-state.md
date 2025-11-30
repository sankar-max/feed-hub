# Chapter 7: State Management with Zustand + GraphQL

## 🎯 TanStack Query vs Zustand - When to Use Each

### TanStack Query (Server State)

- ✅ **Best for**: API data, caching, background refetching
- ✅ **Use cases**: Posts, users, comments (data from server)

### Zustand (Client State)

- ✅ **Best for**: UI state, user preferences, temporary data
- ✅ **Use cases**: Modal open/close, theme, selected items, form state

### Combined Approach (Recommended)

- **TanStack Query**: Manage server data (GraphQL responses)
- **Zustand**: Manage UI/client state
- **Together**: Best of both worlds!

## 📦 Installation

```bash
npm install zustand
```

## 🏗️ Architecture with Both

```
┌─────────────────────────────────────────────────────────────┐
│                     React Components                         │
└──────────────┬─────────────────────────┬────────────────────┘
               │                         │
               ▼                         ▼
┌──────────────────────────┐  ┌──────────────────────────────┐
│   TanStack Query         │  │   Zustand Store              │
│   (Server State)         │  │   (Client State)             │
│                          │  │                              │
│ - Posts cache            │  │ - UI state                   │
│ - Users cache            │  │ - Theme                      │
│ - Auto refetch           │  │ - Modals                     │
│ - Optimistic updates     │  │ - Selected items             │
└──────────────┬───────────┘  └──────────────────────────────┘
               │
               ▼
┌─────────────────────────────────────────────────────────────┐
│              GraphQL Server + Database                       │
└─────────────────────────────────────────────────────────────┘
```

## 🎨 Creating Zustand Stores

### 1. UI State Store

Create `lib/stores/ui-store.ts`:

```typescript
import { create } from "zustand";
import { devtools, persist } from "zustand/middleware";

interface UIState {
  // Theme
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  toggleTheme: () => void;

  // Modals
  isCreatePostModalOpen: boolean;
  openCreatePostModal: () => void;
  closeCreatePostModal: () => void;

  // Sidebar
  isSidebarOpen: boolean;
  toggleSidebar: () => void;

  // Search
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

export const useUIStore = create<UIState>()(
  devtools(
    persist(
      (set) => ({
        // Theme
        theme: "light",
        setTheme: (theme) => set({ theme }),
        toggleTheme: () =>
          set((state) => ({
            theme: state.theme === "light" ? "dark" : "light",
          })),

        // Modals
        isCreatePostModalOpen: false,
        openCreatePostModal: () => set({ isCreatePostModalOpen: true }),
        closeCreatePostModal: () => set({ isCreatePostModalOpen: false }),

        // Sidebar
        isSidebarOpen: true,
        toggleSidebar: () =>
          set((state) => ({ isSidebarOpen: !state.isSidebarOpen })),

        // Search
        searchQuery: "",
        setSearchQuery: (query) => set({ searchQuery: query }),
      }),
      {
        name: "ui-storage", // localStorage key
        partialize: (state) => ({
          theme: state.theme, // Only persist theme
          isSidebarOpen: state.isSidebarOpen,
        }),
      },
    ),
  ),
);
```

### 2. User Preferences Store

Create `lib/stores/preferences-store.ts`:

```typescript
import { create } from "zustand";
import { persist } from "zustand/middleware";

interface PreferencesState {
  // Feed preferences
  feedView: "card" | "compact";
  setFeedView: (view: "card" | "compact") => void;

  // Notifications
  notificationsEnabled: boolean;
  toggleNotifications: () => void;

  // Auto-play videos
  autoPlayVideos: boolean;
  toggleAutoPlayVideos: () => void;

  // Language
  language: string;
  setLanguage: (lang: string) => void;
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      feedView: "card",
      setFeedView: (view) => set({ feedView: view }),

      notificationsEnabled: true,
      toggleNotifications: () =>
        set((state) => ({ notificationsEnabled: !state.notificationsEnabled })),

      autoPlayVideos: false,
      toggleAutoPlayVideos: () =>
        set((state) => ({ autoPlayVideos: !state.autoPlayVideos })),

      language: "en",
      setLanguage: (lang) => set({ language: lang }),
    }),
    {
      name: "preferences-storage",
    },
  ),
);
```

### 3. Selection Store (Multi-select)

Create `lib/stores/selection-store.ts`:

```typescript
import { create } from "zustand";

interface SelectionState {
  selectedPostIds: Set<string>;
  togglePostSelection: (postId: string) => void;
  selectAllPosts: (postIds: string[]) => void;
  clearSelection: () => void;
  isPostSelected: (postId: string) => boolean;
}

export const useSelectionStore = create<SelectionState>((set, get) => ({
  selectedPostIds: new Set(),

  togglePostSelection: (postId) =>
    set((state) => {
      const newSet = new Set(state.selectedPostIds);
      if (newSet.has(postId)) {
        newSet.delete(postId);
      } else {
        newSet.add(postId);
      }
      return { selectedPostIds: newSet };
    }),

  selectAllPosts: (postIds) => set({ selectedPostIds: new Set(postIds) }),

  clearSelection: () => set({ selectedPostIds: new Set() }),

  isPostSelected: (postId) => get().selectedPostIds.has(postId),
}));
```

## 🔄 Combining Zustand with TanStack Query

### Example: Create Post with Both

```typescript
// components/posts/create-post-modal.tsx
"use client";

import { useUIStore } from '@/lib/stores/ui-store';
import { useCreatePost } from '@/hooks/use-posts';
import { Dialog, DialogContent } from '@/components/ui/dialog';
import { useState } from 'react';

export function CreatePostModal() {
  // Zustand: UI state (modal open/close)
  const { isCreatePostModalOpen, closeCreatePostModal } = useUIStore();

  // TanStack Query: Server mutation
  const createPost = useCreatePost();

  // Local component state: Form data
  const [content, setContent] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();

    // Call GraphQL mutation via TanStack Query
    const result = await createPost.mutateAsync({ content });

    if (result.success) {
      // Close modal (Zustand)
      closeCreatePostModal();
      // Clear form
      setContent('');
    }
  }

  return (
    <Dialog open={isCreatePostModalOpen} onOpenChange={closeCreatePostModal}>
      <DialogContent>
        <form onSubmit={handleSubmit}>
          <textarea
            value={content}
            onChange={(e) => setContent(e.target.value)}
            placeholder="What's on your mind?"
          />
          <button type="submit" disabled={createPost.isPending}>
            {createPost.isPending ? 'Posting...' : 'Post'}
          </button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
```

### Example: Feed with Preferences

```typescript
// components/posts/feed.tsx
"use client";

import { useFeed } from '@/hooks/use-posts';
import { usePreferencesStore } from '@/lib/stores/preferences-store';
import { PostCard } from './post-card';
import { PostCardCompact } from './post-card-compact';

export function Feed() {
  // TanStack Query: Server data
  const { data, isLoading } = useFeed();

  // Zustand: User preference
  const feedView = usePreferencesStore((state) => state.feedView);

  if (isLoading) return <div>Loading...</div>;

  const posts = data?.pages.flatMap((page) => page.feed) || [];

  return (
    <div className="space-y-4">
      {posts.map((post) =>
        feedView === 'card' ? (
          <PostCard key={post.id} post={post} />
        ) : (
          <PostCardCompact key={post.id} post={post} />
        )
      )}
    </div>
  );
}
```

### Example: Theme Toggle

```typescript
// components/layout/theme-toggle.tsx
"use client";

import { useUIStore } from '@/lib/stores/ui-store';
import { Moon, Sun } from 'lucide-react';
import { useEffect } from 'react';

export function ThemeToggle() {
  const { theme, toggleTheme } = useUIStore();

  // Apply theme to document
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  return (
    <button onClick={toggleTheme} className="p-2 rounded-lg hover:bg-gray-100">
      {theme === 'light' ? <Moon className="h-5 w-5" /> : <Sun className="h-5 w-5" />}
    </button>
  );
}
```

## 🎯 Advanced Pattern: Sync Zustand with Server

Sometimes you want to sync Zustand state with the server:

```typescript
// lib/stores/user-settings-store.ts
import { create } from "zustand";
import { persist } from "zustand/middleware";
import { graphqlRequest } from "@/lib/graphql-client/client";
import { UPDATE_SETTINGS_MUTATION } from "@/lib/graphql-client/mutations";

interface UserSettingsState {
  emailNotifications: boolean;
  pushNotifications: boolean;

  // Actions
  setEmailNotifications: (enabled: boolean) => void;
  setPushNotifications: (enabled: boolean) => void;

  // Sync with server
  syncWithServer: () => Promise<void>;
}

export const useUserSettingsStore = create<UserSettingsState>()(
  persist(
    (set, get) => ({
      emailNotifications: true,
      pushNotifications: true,

      setEmailNotifications: async (enabled) => {
        set({ emailNotifications: enabled });

        // Sync with server
        await graphqlRequest(UPDATE_SETTINGS_MUTATION, {
          emailNotifications: enabled,
        });
      },

      setPushNotifications: async (enabled) => {
        set({ pushNotifications: enabled });

        // Sync with server
        await graphqlRequest(UPDATE_SETTINGS_MUTATION, {
          pushNotifications: enabled,
        });
      },

      syncWithServer: async () => {
        const settings = get();
        await graphqlRequest(UPDATE_SETTINGS_MUTATION, {
          emailNotifications: settings.emailNotifications,
          pushNotifications: settings.pushNotifications,
        });
      },
    }),
    {
      name: "user-settings-storage",
    },
  ),
);
```

## 🔍 Zustand DevTools

```typescript
import { create } from "zustand";
import { devtools } from "zustand/middleware";

export const useUIStore = create<UIState>()(
  devtools(
    (set) => ({
      // ... your state
    }),
    {
      name: "UIStore", // Name in Redux DevTools
    },
  ),
);
```

Install Redux DevTools extension in your browser to debug Zustand state!

## 📊 When to Use What

### Use TanStack Query For:

```typescript
// ✅ Server data that needs caching
const { data } = useQuery({
  queryKey: ["posts"],
  queryFn: fetchPosts,
});

// ✅ Mutations with optimistic updates
const createPost = useMutation({
  mutationFn: createPostMutation,
  onMutate: optimisticUpdate,
});

// ✅ Data that needs background refetching
const { data } = useQuery({
  queryKey: ["notifications"],
  queryFn: fetchNotifications,
  refetchInterval: 30000, // Poll every 30s
});
```

### Use Zustand For:

```typescript
// ✅ UI state
const { isModalOpen, openModal } = useUIStore();

// ✅ User preferences
const { theme, setTheme } = usePreferencesStore();

// ✅ Temporary selections
const { selectedIds, toggleSelection } = useSelectionStore();

// ✅ Form state (complex forms)
const { formData, updateField } = useFormStore();
```

### Use Local State (useState) For:

```typescript
// ✅ Component-specific state
const [isOpen, setIsOpen] = useState(false);

// ✅ Simple form inputs
const [email, setEmail] = useState("");

// ✅ Temporary UI state
const [showTooltip, setShowTooltip] = useState(false);
```

## 🎨 Complete Example: Post with All Three

```typescript
"use client";

import { useState } from 'react';
import { useToggleLike } from '@/hooks/use-posts'; // TanStack Query
import { useSelectionStore } from '@/lib/stores/selection-store'; // Zustand
import { useUIStore } from '@/lib/stores/ui-store'; // Zustand

export function PostCard({ post }) {
  // Local state: Dropdown open/close
  const [isMenuOpen, setIsMenuOpen] = useState(false);

  // TanStack Query: Server mutation
  const toggleLike = useToggleLike();

  // Zustand: Selection state
  const { isPostSelected, togglePostSelection } = useSelectionStore();

  // Zustand: Theme
  const theme = useUIStore((state) => state.theme);

  return (
    <div className={theme === 'dark' ? 'bg-gray-800' : 'bg-white'}>
      {/* Selection checkbox */}
      <input
        type="checkbox"
        checked={isPostSelected(post.id)}
        onChange={() => togglePostSelection(post.id)}
      />

      {/* Content */}
      <p>{post.content}</p>

      {/* Like button (TanStack Query mutation) */}
      <button onClick={() => toggleLike.mutate(post.id)}>
        {post.isLiked ? '❤️' : '🤍'} {post.likesCount}
      </button>

      {/* Menu (local state) */}
      <button onClick={() => setIsMenuOpen(!isMenuOpen)}>•••</button>
      {isMenuOpen && <div>Menu items...</div>}
    </div>
  );
}
```

## 🚀 Best Practices

### 1. Keep Stores Focused

```typescript
// ✅ Good: Separate stores
useUIStore(); // UI state
usePreferencesStore(); // User preferences
useSelectionStore(); // Selection state

// ❌ Bad: One giant store
useAppStore(); // Everything mixed together
```

### 2. Use Selectors

```typescript
// ✅ Good: Select only what you need
const theme = useUIStore((state) => state.theme);

// ❌ Bad: Select entire store
const { theme } = useUIStore(); // Re-renders on any state change
```

### 3. Persist Only What's Needed

```typescript
persist(
  (set) => ({
    /* state */
  }),
  {
    name: "storage-key",
    partialize: (state) => ({
      theme: state.theme, // Only persist theme
      // Don't persist temporary UI state
    }),
  },
);
```

## ✅ Summary

**TanStack Query + Zustand = Perfect Combo!**

- **TanStack Query**: Server state, caching, GraphQL responses
- **Zustand**: Client state, UI preferences, selections
- **useState**: Component-local temporary state

This gives you:

- ✅ Efficient server data management
- ✅ Persistent user preferences
- ✅ Clean separation of concerns
- ✅ Great developer experience

---

**Continue to:** [Chapter 9: Caching Strategies](./09-caching.md)
