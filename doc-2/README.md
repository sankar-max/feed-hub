# Social Media App with GraphQL

## Complete Guide: GraphQL Server + TanStack Query + Drizzle + NeonDB

Welcome to the **GraphQL-focused** guide for building a production-ready social media application!

> [!IMPORTANT]
> This is a **complete GraphQL implementation** using:
>
> - ✅ **GraphQL Server** with Pothos (type-safe schema builder)
> - ✅ **TanStack Query** for client-side caching (better than Apollo!)
> - ✅ **Drizzle ORM** for database operations
> - ✅ **NeonDB** serverless PostgreSQL
> - ✅ **Next.js 14+** App Router

## 🎯 What Makes This Different?

Unlike the `doc` folder (Server Actions), this guide uses:

- **GraphQL** for all API operations
- **TanStack Query** instead of Apollo Client (simpler, smaller)

### GraphQL Concepts

- ✅ Schema design and type system
- ✅ Queries, Mutations, and Subscriptions
- ✅ Resolvers and data fetching
- ✅ N+1 problem and DataLoader
- ✅ Authentication and authorization
- ✅ Error handling
- ✅ Pagination and filtering

### TanStack Query + GraphQL

- ✅ Using TanStack Query with GraphQL
- ✅ Optimistic updates
- ✅ Cache invalidation strategies
- ✅ Infinite queries for feeds
- ✅ Prefetching and background updates
- ✅ Error and loading states

### Production Best Practices

- ✅ Type safety with TypeScript
- ✅ Performance optimization
- ✅ Security best practices
- ✅ Monitoring and debugging
- ✅ Testing GraphQL APIs

## 🛠️ Tech Stack

````
┌─────────────────────────────────────────────────────────┐
│                   Frontend (React)                       │
│  ┌────────────────────────────────────────────────────┐ │
│  │  TanStack Query + graphql-request                  │ │
│  └────────────────┬───────────────────────────────────┘ │
└───────────────────┼─────────────────────────────────────┘
                    │ GraphQL Query/Mutation
                    ▼
┌─────────────────────────────────────────────────────────┐
│              GraphQL Server (Pothos)                     │
│  ┌────────────────────────────────────────────────────┐ │
│  │  Schema → Resolvers → Drizzle ORM                  │ │
│  └────────────────┬───────────────────────────────────┘ │
└───────────────────┼─────────────────────────────────────┘
                    │
                    ▼
## 🚀 Quick Start

```bash
# Create Next.js project
npx create-next-app@latest social-graphql --typescript --tailwind --app

# Install GraphQL dependencies
npm install graphql @pothos/core @pothos/plugin-drizzle
npm install @apollo/server @as-integrations/next

# Install client dependencies
npm install @tanstack/react-query graphql-request

# Install state management
npm install zustand

# Install database dependencies
npm install drizzle-orm @neondatabase/serverless
npm install -D drizzle-kit

# Install auth and utilities
npm install better-auth zod
````

## 📖 How to Use This Guide

1. **Follow in Order**: Start from chapter 1 and progress sequentially
2. **Code Along**: Build the app as you read
3. **Experiment**: Try modifications and explore
4. **Compare**: Reference the `doc` folder to see Server Actions approach

## 🎯 GraphQL vs Server Actions

| Feature            | GraphQL (This Guide)    | Server Actions (doc folder) |
| ------------------ | ----------------------- | --------------------------- |
| **API Type**       | GraphQL                 | Direct functions            |
| **Client**         | TanStack Query          | TanStack Query              |
| **Flexibility**    | Client controls queries | Server controls data        |
| **Type Safety**    | Schema + TypeScript     | TypeScript only             |
| **Learning Curve** | Steeper                 | Easier                      |
| **Bundle Size**    | ~15kb                   | ~5kb                        |
| **Best For**       | APIs, mobile apps       | Internal Next.js apps       |

## 💡 Why Learn GraphQL?

Even though Server Actions are simpler, GraphQL is valuable because:

1. **Industry Standard**: Used by Facebook, GitHub, Shopify, Netflix
2. **Mobile Apps**: Perfect for React Native, Flutter apps
3. **Public APIs**: Better for third-party integrations
4. **Career**: High-demand skill in job market
5. **Flexibility**: Clients can request exactly what they need

## 🎓 Prerequisites

- Basic JavaScript/TypeScript
- React fundamentals
- Next.js basics
- Understanding of REST APIs (helpful)
- SQL basics

## 🤝 Support

- Compare with Server Actions in `doc` folder
- Use QUICK-REFERENCE.md for common patterns
- Check examples in each chapter

---

**Ready to learn GraphQL?** Start with [Chapter 1: Getting Started](./01-setup.md)!
