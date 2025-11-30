# Chapter 7: Deployment & Production

## 🚀 Deployment Options

### Option 1: Vercel (Recommended) ⭐

**Why Vercel?**

- ✅ Built by Next.js creators
- ✅ Zero configuration
- ✅ Automatic HTTPS
- ✅ Edge functions
- ✅ Generous free tier

**Steps:**

1. **Install Vercel CLI**

```bash
npm install -g vercel
```

2. **Deploy**

```bash
vercel
```

3. **Environment Variables**
   - Go to Vercel Dashboard → Your Project → Settings → Environment Variables
   - Add all variables from `.env.local`

4. **Custom Domain** (Optional)
   - Settings → Domains → Add Domain
   - Follow DNS configuration instructions

### Option 2: Railway

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Initialize project
railway init

# Deploy
railway up
```

### Option 3: Self-Hosted (VPS)

For DigitalOcean, AWS EC2, or any VPS:

```bash
# 1. Build the app
npm run build

# 2. Start production server
npm start

# 3. Use PM2 for process management
npm install -g pm2
pm2 start npm --name "social-app" -- start
pm2 save
pm2 startup
```

## 🔧 Production Checklist

### 1. Environment Variables

Create `.env.production`:

```env
# Database
DATABASE_URL="your-neon-production-url"

# Auth
BETTER_AUTH_SECRET="production-secret-here"
BETTER_AUTH_URL="https://yourdomain.com"

# OAuth
GOOGLE_CLIENT_ID="production-client-id"
GOOGLE_CLIENT_SECRET="production-secret"

# Uploadthing
UPLOADTHING_SECRET="production-secret"
UPLOADTHING_APP_ID="production-app-id"

# Optional
NEXT_PUBLIC_APP_URL="https://yourdomain.com"
```

### 2. Database Migrations

```bash
# Generate migration
npx drizzle-kit generate

# Apply to production database
DATABASE_URL="production-url" npx drizzle-kit migrate
```

### 3. Security Headers

Update `next.config.ts`:

```typescript
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          {
            key: "X-DNS-Prefetch-Control",
            value: "on",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=63072000; includeSubDomains; preload",
          },
          {
            key: "X-Frame-Options",
            value: "SAMEORIGIN",
          },
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "origin-when-cross-origin",
          },
        ],
      },
    ];
  },
  images: {
    domains: ["uploadthing.com", "utfs.io"],
  },
};

export default nextConfig;
```

### 4. Enable Email Verification

Update `lib/auth/config.ts`:

```typescript
export const auth = betterAuth({
  // ... other config
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true, // Enable in production
  },
  emailVerification: {
    sendVerificationEmail: async ({ user, url }) => {
      // Send email using your email service
      // Example: Resend, SendGrid, AWS SES
      await sendEmail({
        to: user.email,
        subject: "Verify your email",
        html: `Click here to verify: ${url}`,
      });
    },
  },
});
```

### 5. Error Monitoring

Install Sentry:

```bash
npm install @sentry/nextjs
```

Create `sentry.client.config.ts`:

```typescript
import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  tracesSampleRate: 1.0,
  environment: process.env.NODE_ENV,
});
```

### 6. Performance Monitoring

```typescript
// app/layout.tsx
import { SpeedInsights } from "@vercel/speed-insights/next";
import { Analytics } from "@vercel/analytics/react";

export default function RootLayout({ children }) {
  return (
    <html>
      <body>
        {children}
        <SpeedInsights />
        <Analytics />
      </body>
    </html>
  );
}
```

## 📊 Database Optimization

### Connection Pooling

NeonDB handles this automatically, but for other databases:

```typescript
import { Pool } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-serverless";

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
export const db = drizzle(pool);
```

### Database Backups

NeonDB provides automatic backups, but you can also:

```bash
# Manual backup
pg_dump $DATABASE_URL > backup.sql

# Restore
psql $DATABASE_URL < backup.sql
```

## 🔍 Monitoring & Logging

### Application Logs

```typescript
// lib/logger.ts
export const logger = {
  info: (message: string, meta?: any) => {
    console.log(
      JSON.stringify({ level: "info", message, meta, timestamp: new Date() }),
    );
  },
  error: (message: string, error?: any) => {
    console.error(
      JSON.stringify({ level: "error", message, error, timestamp: new Date() }),
    );
  },
};

// Usage in Server Actions
import { logger } from "@/lib/logger";

export async function createPost(input: unknown) {
  try {
    logger.info("Creating post", { userId: user.id });
    // ... create post
    logger.info("Post created", { postId: post.id });
  } catch (error) {
    logger.error("Failed to create post", error);
    throw error;
  }
}
```

## 🚦 CI/CD Pipeline

### GitHub Actions

Create `.github/workflows/deploy.yml`:

```yaml
name: Deploy

on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest

    steps:
      - uses: actions/checkout@v3

      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: "18"

      - name: Install dependencies
        run: npm ci

      - name: Run tests
        run: npm test

      - name: Build
        run: npm run build

      - name: Deploy to Vercel
        uses: amondnet/vercel-action@v20
        with:
          vercel-token: ${{ secrets.VERCEL_TOKEN }}
          vercel-org-id: ${{ secrets.ORG_ID }}
          vercel-project-id: ${{ secrets.PROJECT_ID }}
```

## 📈 Scaling Considerations

### 1. Database Scaling

NeonDB auto-scales, but monitor:

- Connection pool size
- Query performance
- Index usage

### 2. Caching Strategy

```typescript
// Use Redis for session storage
import { Redis } from "@upstash/redis";

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_URL!,
  token: process.env.UPSTASH_REDIS_TOKEN!,
});

// Cache expensive queries
export async function getTrendingPosts() {
  const cached = await redis.get("trending-posts");
  if (cached) return cached;

  const posts = await db.query.posts.findMany({
    // ... expensive query
  });

  await redis.set("trending-posts", posts, { ex: 300 }); // 5 min cache
  return posts;
}
```

### 3. CDN for Static Assets

Vercel automatically uses CDN, but for self-hosted:

- Use Cloudflare
- Enable image optimization
- Cache static files

## ✅ Post-Deployment

### 1. Test Everything

- [ ] User registration
- [ ] Login/logout
- [ ] Create posts
- [ ] Like/unlike
- [ ] Comments
- [ ] Follow/unfollow
- [ ] Image uploads
- [ ] Notifications
- [ ] Search

### 2. Monitor

- [ ] Error rates (Sentry)
- [ ] Performance (Vercel Analytics)
- [ ] Database queries (NeonDB dashboard)
- [ ] API response times

### 3. SEO

Add metadata to pages:

```typescript
// app/(main)/profile/[username]/page.tsx
import type { Metadata } from "next";

export async function generateMetadata({ params }): Promise<Metadata> {
  const profile = await getProfile(params.username);

  return {
    title: `${profile.name} (@${profile.username})`,
    description: profile.bio || `Check out ${profile.name}'s profile`,
    openGraph: {
      images: [profile.avatar || "/default-avatar.png"],
    },
  };
}
```

## 🎉 Congratulations!

You've built and deployed a full-stack social media application with:

✅ Modern tech stack (Next.js, NeonDB, Drizzle, TanStack Query)  
✅ Secure authentication  
✅ Real-time features  
✅ Image uploads  
✅ Optimized performance  
✅ Production-ready deployment

## 📚 Next Steps

- Add direct messaging
- Implement stories/reels
- Add video support
- Build mobile app with React Native
- Add AI features (content moderation, recommendations)

## 🤝 Resources

- [Next.js Docs](https://nextjs.org/docs)
- [Drizzle ORM Docs](https://orm.drizzle.team)
- [TanStack Query Docs](https://tanstack.com/query)
- [NeonDB Docs](https://neon.tech/docs)
- [Better-Auth Docs](https://better-auth.com)

---

**Happy coding! 🚀**
