# Shopify App Development Guide (React Router & Prisma)

Welcome to the **Shopify Telegram Notification App** codebase! This repository is built on the modern **Shopify App Template for React Router** (using React Router v7 and Prisma ORM). 

This guide provides a comprehensive overview of the architecture, folder structure, database configurations, and workflows to help you learn and build Shopify apps.

---

## 📁 Project Folder Structure

Understanding where files live and what their responsibilities are is the first step to building features.

```
telegram-notification/
├── app/                        # Main application logic
│   ├── routes/                 # App routes (URLs) and webhooks
│   │   ├── app._index.tsx      # App Home / Settings page
│   │   ├── app.templates.tsx   # Message Template customizer page
│   │   ├── app.tsx             # Main layout, nav bar & providers
│   │   ├── auth.$.tsx          # OAuth authentication routes
│   │   └── webhooks.*.tsx      # Shopify Webhook listeners (Orders, Customers, etc.)
│   ├── db.server.ts            # Prisma Database Client setup (Server-only)
│   ├── root.tsx                # React Router root entry point (Styles, scripts, head tags)
│   ├── routes.ts               # Routing map configuration (Flat-routes layout)
│   ├── shopify.server.ts       # Shopify Node library configurations (Scopes, API version, config)
│   ├── utils.ts                # Client & Server shared helper functions
│   └── utils.server.ts         # Server-only utilities (Backwards compatibility)
├── prisma/                     # Database schemas and migrations
│   ├── dev.sqlite              # Local development database (SQLite)
│   ├── schema.prisma           # Prisma Database schema definitions
│   └── migrations/             # Generated database schema history
├── public/                     # Static assets (images, icons, robots.txt)
├── shopify.app.toml            # Shopify App configuration file (Scopes, webhook topics, names)
├── package.json                # Project scripts and dependencies
├── vite.config.ts              # Vite compiler configuration
└── tsconfig.json               # TypeScript configuration
```

### Folder Explanations in Detail:

*   **`app/`**: This houses your React, React Router, and Server components.
*   **`app/routes/`**: Contains route files. In React Router v7, a flat file naming convention is used (e.g., `app.templates.tsx` becomes `https://your-domain.com/app/templates`).
*   **`prisma/`**: Houses your Prisma schema, which describes your database tables, relations, and types. Running migrations outputs SQL files here.
*   **`shopify.app.toml`**: The single source of truth for your app configuration. Shopify CLI syncs this file to your partner dashboard on start/deploy.

---

## 🛠️ Root Configuration Files (What They Mean)

1.  **`shopify.app.toml`**: Configures app names, URLs, scopes (permissions like `read_customers`, `read_orders`), and declares webhooks. 
2.  **`app/shopify.server.ts`**: Configures the `@shopify/shopify-app-react-router` server-side library. It initializes OAuth and defines the API version, billing options, and DB storage adapter.
3.  **`app/db.server.ts`**: Ensures a single Prisma client instance is shared across your backend to avoid running out of database connections.
4.  **`app/routes.ts`**: Uses `flatRoutes()` to automatically generate route configs based on files in the `app/routes/` directory.

---

## 🛣️ How to Create a New Page & Route

React Router v7 uses **file-system routing**. Every file inside `app/routes/` automatically becomes a route.

### Step 1: Create the Route File
To create a page at `/app/analytics`, create a new file named `app/routes/app.analytics.tsx`.

### Step 2: Use the standard Page Template (Loader & Action pattern)
Each page utilizes the **Loader-Action** architecture:
-   **`loader`**: Runs on the server *before* rendering. Use this to fetch database entries or query the Shopify Admin API.
-   **`action`**: Runs on the server when a form is submitted (POST request). Use this to modify database records or call API mutations.
-   **`default export`**: The React component that renders the frontend page.

Here is a boilerplate route file:

```tsx
import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useLoaderData, useFetcher } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

// 1. Loader (Server-side fetch)
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const data = await db.telegramSettings.findUnique({
    where: { shop: session.shop },
  });
  return { shop: session.shop, data };
};

// 2. Action (Server-side write)
export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const formData = await request.formData();
  const value = formData.get("newValue") as string;
  
  await db.telegramSettings.update({
    where: { shop: session.shop },
    data: { chatId: value }
  });
  
  return { success: true };
};

// 3. React Component (Frontend)
export default function AnalyticsPage() {
  const { shop, data } = useLoaderData<typeof loader>();
  const fetcher = useFetcher();

  return (
    <s-page heading="Analytics Dashboard">
      <s-section heading="Overview">
        <s-paragraph>Welcome to the analytics page for {shop}.</s-paragraph>
      </s-section>
    </s-page>
  );
}
```

---

## 🧭 How Navigation Works

Navigation links displayed at the top of the app are configured inside the App Bridge layout file `app/routes/app.tsx`.

To add a new link to the top menu bar, update the `<s-app-nav>` component in `app/routes/app.tsx`:

```tsx
export default function App() {
  const { apiKey } = useLoaderData<typeof loader>();

  return (
    <AppProvider embedded apiKey={apiKey}>
      <s-app-nav>
        <s-link href="/app">Home</s-link>
        <s-link href="/app/templates">Message Templates</s-link>
        <s-link href="/app/analytics">Analytics</s-link> {/* Added Link */}
      </s-app-nav>
      <Outlet />
    </AppProvider>
  );
}
```

> [!NOTE]
> Always use `<s-link>` or React Router's `<Link>` for navigation. Using raw standard `<a>` tags causes a full-page reload and will drop the App Bridge iframe security/auth state.

---

## 🗄️ Prisma & Database Workflow

This project uses **Prisma** to manage database schemas. The local database is SQLite, stored in `prisma/dev.sqlite`.

### How to Modify the Database:

1.  **Modify the Schema**: Open `prisma/schema.prisma` and add/modify models.
    ```prisma
    model TelegramSettings {
      id               String   @id @default(uuid())
      shop             String   @unique
      botToken         String?
      chatId           String?
      newField         String?  // Your new column
    }
    ```
2.  **Push Changes**: Run the Prisma db push command to update the SQLite database file:
    ```shell
    npx prisma db push
    ```
3.  **Generate Prisma Client**: Generate updated TS typings for your database queries:
    ```shell
    npx prisma generate
    ```

> [!WARNING]
> If you get an `EPERM` error when running `npx prisma generate`, a running dev server process is holding a file lock. Stop the `npm run dev` task, run the prisma command, and restart the server.

---

## 🔌 Connecting to and Querying the Shopify Admin API

The app queries the Shopify Admin API using GraphQL or REST via the authenticated session client.

### 1. GraphQL Queries & Mutations
To query shop data from a `loader` or `action`:

```typescript
export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { admin } = await authenticate.admin(request);

  const response = await admin.graphql(`
    #graphql
    query getShopDetails {
      shop {
        name
        primaryDomain {
          url
        }
      }
    }
  `);

  const responseJson = await response.json();
  return { shopDetails: responseJson.data.shop };
};
```

---

## 🪝 How Webhooks Work

Webhooks allow your app to listen to real-time events in the shop (e.g. order placed, customer registered).

### Step 1: Register in `shopify.app.toml`
Add your subscription under the `[webhooks]` block:

```toml
[[webhooks.subscriptions]]
uri = "/webhooks/orders/create"
topics = [ "orders/create" ]
```

### Step 2: Create the Webhook Route File
Create `app/routes/webhooks.orders.create.tsx`. This file listens to the incoming POST request:

```tsx
import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  // 1. Authenticate and verify Shopify HMAC signature
  const { shop, payload, topic } = await authenticate.webhook(request);

  console.log(`Received Webhook: ${topic} for ${shop}`);

  // 2. Perform background processing (e.g. send Telegram message)
  const orderId = payload.id;
  const price = payload.total_price;

  // Perform notification logic here...

  // 3. Always return a 200 OK Response immediately to acknowledge receipt
  return new Response();
};
```

---

## 🚀 Commands Cheat Sheet

| Command | Purpose |
| :--- | :--- |
| `npm run dev` | Starts the app dev server, handles OAuth redirects, opens tunnels |
| `npx prisma db push` | Updates database tables without requiring SQL migration scripts |
| `npx prisma generate` | Generates modern type safety code helper maps for Prisma |
| `npm run build` | Builds the production bundle |
| `shopify app deploy` | Uploads settings to Partner Dashboard |
#   S h o p i f y - T e l e g r a m - N o t i f i c a t i o n - A p p  
 