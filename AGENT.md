# Telegram Notification Shopify App

## Overview

This is a Shopify embedded app that sends real-time Telegram notifications to store owners whenever important store events happen.

The app listens to Shopify webhooks such as:

- New Order Created
- New Customer Registered
- Order Paid
- Order Fulfilled
- Order Cancelled

When an event occurs, the app sends a formatted message to a Telegram bot which forwards the message directly to the merchant's Telegram chat.

---

# Main Goal

The primary goal of this app is to provide instant Telegram alerts for Shopify merchants without requiring them to constantly monitor the Shopify admin dashboard.

---

# Tech Stack

## Frontend
- React Router
- Shopify Polaris
- App Bridge

## Backend
- Node.js
- Shopify App Remix/React Router Template
- Prisma ORM
- SQLite (development)
- PostgreSQL (production recommended)

## External APIs
- Shopify Admin API
- Shopify Webhooks
- Telegram Bot API

---

# Core Features

## 1. Telegram Notifications

Send Telegram messages for:

### Orders
- Order Created
- Order Paid
- Order Fulfilled
- Order Cancelled

### Customers
- Customer Created

---

## 2. Merchant Settings

Store owners can:

- Add Telegram Bot Token
- Add Telegram Chat ID
- Enable/Disable notifications
- Select notification types

---

## 3. Webhook Handling

The app registers Shopify webhooks automatically during installation.

Example webhooks:

- orders/create
- orders/paid
- orders/fulfilled
- orders/cancelled
- customers/create
- app/uninstalled

---

# Telegram Message Example

## New Order

```text
🛒 New Order Received

Store: Example Store
Order: #1025
Customer: John Doe
Total: $125.00

Products:
- Black Hoodie x1
- Sneakers x2

Payment Status: Paid
Fulfillment Status: Unfulfilled