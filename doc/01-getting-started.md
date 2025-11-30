# Chapter 1: Getting Started

## 📋 Prerequisites

Before we begin, make sure you have:

- **Node.js** 18.17 or later installed
- **Package Manager**: npm, yarn, pnpm, or bun
- **Code Editor**: VS Code (recommended) with extensions:
  - ESLint
  - Prettier
  - Tailwind CSS IntelliSense
  - Drizzle ORM extension
- **Git** for version control
- **Basic Knowledge**:
  - JavaScript/TypeScript fundamentals
  - React basics
  - Next.js App Router
  - Async/await and Promises

## 🎯 Project Overview

We're building a **full-stack social media application** with these features:

### Core Features

- ✅ User authentication (email/password, OAuth)
- ✅ User profiles with bio, avatar, cover photo
- ✅ Create, edit, delete posts (text + images)
- ✅ Like and unlike posts
- ✅ Comment on posts with nested replies
- ✅ Follow/unfollow users
- ✅ Personalized feed (posts from followed users)
- ✅ User search and discovery
- ✅ Notifications system
- ✅ Real-time updates

### Tech Stack Decision: Server Actions vs GraphQL

> [!IMPORTANT]
> **We'll use Next.js Server Actions + TanStack Query instead of GraphQL!**
>
> **Why?**
>
> - ✅ Simpler setup (no separate GraphQL server needed)
> - ✅ Better TypeScript integration
> - ✅ Built-in with Next.js 14+
> - ✅ TanStack Query provides excellent caching
> - ✅ Less boilerplate code
> - ✅ Better for server-side rendering

**Our Stack:**

- **Frontend**: Next.js 14+ (App Router), React 19, TypeScript
- **Backend**: Next.js Server Actions
- **Database**: NeonDB (Serverless PostgreSQL)
- **ORM**: Drizzle ORM
- **Data Fetching**: TanStack Query (React Query)
- **Authentication**: Better-Auth or NextAuth.js v5
- **File Upload**: Uploadthing
- **Styling**: Tailwind CSS
- **Validation**: Zod

## 🚀 Initial Setup

### Step 1: Create Next.js Project

You already have a Next.js project, but here's how to create a new one:

```bash
# Using create-next-app
npx create-next-app@latest social-app --typescript --tailwind --app --eslint

# Or if you prefer bun (faster)
bunx create-next-app@latest social-app --typescript --tailwind --app --eslint
```

**Configuration choices:**

- ✅ TypeScript: Yes
- ✅ ESLint: Yes
- ✅ Tailwind CSS: Yes
- ✅ `src/` directory: No (we'll use app directory)
- ✅ App Router: Yes
- ✅ Import alias: Yes (@/\*)

### Step 2: Install Core Dependencies

```bash
# Navigate to your project
cd social-app

# Database & ORM
npm install drizzle-orm @neondatabase/serverless
npm install -D drizzle-kit

# TanStack Query for data fetching & caching
npm install @tanstack/react-query

# Authentication (we'll use Better-Auth - modern alternative to NextAuth)
npm install better-auth

# Validation
npm install zod

# File uploads
npm install uploadthing @uploadthing/react

# UI Components (if not already installed)
npm install @radix-ui/react-dialog @radix-ui/react-dropdown-menu
npm install @radix-ui/react-avatar @radix-ui/react-label
npm install class-variance-authority clsx tailwind-merge
npm install lucide-react

# Date handling
npm install date-fns

# Additional utilities
npm install nanoid
```

### Step 3: Project Structure

Create this folder structure:

```
social-app/
├── app/
│   ├── (auth)/              # Auth routes (login, register)
│   │   ├── login/
│   │   └── register/
│   ├── (main)/              # Main app routes (protected)
│   │   ├── feed/
│   │   ├── profile/
│   │   ├── notifications/
│   │   └── layout.tsx
│   ├── api/                 # API routes
│   │   ├── auth/
│   │   └── uploadthing/
│   ├── actions/             # Server Actions
│   │   ├── auth.ts
│   │   ├── posts.ts
│   │   ├── users.ts
│   │   └── comments.ts
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                  # Reusable UI components
│   ├── auth/                # Auth-related components
│   ├── posts/               # Post components
│   ├── profile/             # Profile components
│   └── layout/              # Layout components
├── lib/
│   ├── db/
│   │   ├── schema.ts        # Drizzle schema
│   │   ├── index.ts         # DB connection
│   │   └── migrations/      # DB migrations
│   ├── auth/
│   │   └── config.ts        # Auth configuration
│   ├── validations/         # Zod schemas
│   └── utils.ts             # Utility functions
├── hooks/                   # Custom React hooks
├── types/                   # TypeScript types
├── public/                  # Static assets
├── drizzle.config.ts        # Drizzle configuration
└── .env.local               # Environment variables
```

### Step 4: Environment Variables Setup

Create a `.env.local` file:

```env
# Database (we'll get this from NeonDB in next chapter)
DATABASE_URL="postgresql://..."

# Better Auth
BETTER_AUTH_SECRET="generate-a-random-secret-here"
BETTER_AUTH_URL="http://localhost:3000"

# Uploadthing (we'll get this later)
UPLOADTHING_SECRET=""
UPLOADTHING_APP_ID=""

# Optional: OAuth providers
GOOGLE_CLIENT_ID=""
GOOGLE_CLIENT_SECRET=""
GITHUB_CLIENT_ID=""
GITHUB_CLIENT_SECRET=""
```

> [!TIP]
> Generate a secure secret for `BETTER_AUTH_SECRET`:
>
> ```bash
> openssl rand -base64 32
> ```

### Step 5: Configure Drizzle

Create `drizzle.config.ts` in your root:

```typescript
import type { Config } from "drizzle-kit";

export default {
  schema: "./lib/db/schema.ts",
  out: "./lib/db/migrations",
  dialect: "postgresql",
  dbCredentials: {
    url: process.env.DATABASE_URL!,
  },
} satisfies Config;
```

### Step 6: Setup TanStack Query Provider

Create `app/providers.tsx`:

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
            // With Server Actions, we can use longer stale times
            staleTime: 60 * 1000, // 1 minute
            gcTime: 5 * 60 * 1000, // 5 minutes (formerly cacheTime)
            refetchOnWindowFocus: false,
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

Update `app/layout.tsx`:

```typescript
import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Providers } from "./providers";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: "Social App",
  description: "A modern social media application",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className={inter.className}>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
```

## 🎨 Utility Setup

Create `lib/utils.ts`:

```typescript
import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(new Date(date));
}

export function formatRelativeTime(date: Date | string): string {
  const now = new Date();
  const then = new Date(date);
  const diffInSeconds = Math.floor((now.getTime() - then.getTime()) / 1000);

  if (diffInSeconds < 60) return "just now";
  if (diffInSeconds < 3600) return `${Math.floor(diffInSeconds / 60)}m ago`;
  if (diffInSeconds < 86400) return `${Math.floor(diffInSeconds / 3600)}h ago`;
  if (diffInSeconds < 604800)
    return `${Math.floor(diffInSeconds / 86400)}d ago`;

  return formatDate(date);
}
```

## ✅ Verification

Run your development server:

```bash
npm run dev
# or
bun dev
```

Visit `http://localhost:3000` - you should see your Next.js app running!

## 📚 What's Next?

In the next chapter, we'll:

1. Set up NeonDB (serverless PostgreSQL)
2. Design our database schema with Drizzle ORM
3. Create migrations
4. Set up database connection

---

**Continue to:** [Chapter 2: Database Setup](./02-database-setup.md)
