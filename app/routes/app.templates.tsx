import type { LoaderFunctionArgs, ActionFunctionArgs } from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useState, useEffect } from "react";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { formatTemplate } from "../utils";

const DEFAULT_ORDER = "🔔 <b>New Order Received!</b>\n\n<b>Order:</b> {order_name}\n<b>Customer:</b> {customer_name}\n<b>Total Price:</b> {total_price} {currency}\n\n<a href='{admin_url}'>View Order in Shopify Admin</a>";
const DEFAULT_CUSTOMER = "👤 <b>New Customer Created!</b>\n\n<b>Name:</b> {customer_name}\n<b>Email:</b> {customer_email}\n<b>Phone:</b> {customer_phone}\n<b>Country:</b> {customer_country}\n\n<a href='{admin_url}'>View Customer in Shopify Admin</a>";
const DEFAULT_CONSENT = "✉️ <b>New Email Marketing Subscriber!</b>\n\n<b>Email:</b> {email}\n<b>Status:</b> {status}\n<b>Opt-in Level:</b> {opt_in_level}\n\n<a href='{admin_url}'>View Customer in Shopify Admin</a>";
const DEFAULT_SUBSCRIPTION = "💳 <b>New Subscription Contract!</b>\n\n<b>Contract ID:</b> {contract_id}\n<b>Status:</b> {status}\n<b>Next Billing Date:</b> {next_billing_date}\n\n<a href='{admin_url}'>View Contract in Shopify Admin</a>";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const settings = await db.telegramSettings.findUnique({
    where: { shop },
  });

  return {
    shop,
    settings: {
      orderTemplate: settings?.orderTemplate ?? DEFAULT_ORDER,
      customerTemplate: settings?.customerTemplate ?? DEFAULT_CUSTOMER,
      consentTemplate: settings?.consentTemplate ?? DEFAULT_CONSENT,
      subscriptionTemplate: settings?.subscriptionTemplate ?? DEFAULT_SUBSCRIPTION,
    },
  };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const formData = await request.formData();
  const orderTemplate = formData.get("orderTemplate") as string;
  const customerTemplate = formData.get("customerTemplate") as string;
  const consentTemplate = formData.get("consentTemplate") as string;
  const subscriptionTemplate = formData.get("subscriptionTemplate") as string;

  try {
    await db.telegramSettings.upsert({
      where: { shop },
      update: {
        orderTemplate,
        customerTemplate,
        consentTemplate,
        subscriptionTemplate,
      },
      create: {
        shop,
        orderTemplate,
        customerTemplate,
        consentTemplate,
        subscriptionTemplate,
      },
    });
    return { success: true, message: "Templates saved successfully! 🎉" };
  } catch (error) {
    console.error("Failed to update templates:", error);
    return { success: false, message: "Failed to save templates. Please try again." };
  }
};

export default function Templates() {
  const { shop, settings } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();

  const [orderTemplate, setOrderTemplate] = useState(settings.orderTemplate);
  const [customerTemplate, setCustomerTemplate] = useState(settings.customerTemplate);
  const [consentTemplate, setConsentTemplate] = useState(settings.consentTemplate);
  const [subscriptionTemplate, setSubscriptionTemplate] = useState(settings.subscriptionTemplate);

  const [activeTab, setActiveTab] = useState<"order" | "customer" | "consent" | "subscription">("order");
  const [isSavedBanner, setIsSavedBanner] = useState(false);

  useEffect(() => {
    if (fetcher.data?.success) {
      setIsSavedBanner(true);
      const timer = setTimeout(() => setIsSavedBanner(false), 5000);
      return () => clearTimeout(timer);
    }
  }, [fetcher.data]);

  const handleSave = () => {
    const formData = new FormData();
    formData.append("orderTemplate", orderTemplate);
    formData.append("customerTemplate", customerTemplate);
    formData.append("consentTemplate", consentTemplate);
    formData.append("subscriptionTemplate", subscriptionTemplate);
    fetcher.submit(formData, { method: "POST" });
  };

  const handleResetDefault = () => {
    if (activeTab === "order") setOrderTemplate(DEFAULT_ORDER);
    if (activeTab === "customer") setCustomerTemplate(DEFAULT_CUSTOMER);
    if (activeTab === "consent") setConsentTemplate(DEFAULT_CONSENT);
    if (activeTab === "subscription") setSubscriptionTemplate(DEFAULT_SUBSCRIPTION);
  };

  // Live preview parser
  const getPreviewText = () => {
    const shopName = shop ? shop.split(".")[0] : "store";
    if (activeTab === "order") {
      return formatTemplate(orderTemplate, {
        order_name: "#1052",
        customer_name: "Jakir Hossen",
        customer_email: "jakirtest@gmail.com",
        total_price: "128.50",
        currency: "USD",
        items: "• Shopify Developer Hoodie (x1)\n• Shopify Sticker Pack (x2)",
        admin_url: "#",
      });
    }
    if (activeTab === "customer") {
      return formatTemplate(customerTemplate, {
        customer_name: "Jakir Hossen",
        customer_email: "jakirtest@gmail.com",
        customer_phone: "+1 (555) 019-2834",
        customer_country: "Bangladesh",
        admin_url: "#",
      });
    }
    if (activeTab === "consent") {
      return formatTemplate(consentTemplate, {
        email: "jakirtest@gmail.com",
        status: "subscribed",
        opt_in_level: "single_opt_in",
        admin_url: "#",
      });
    }
    // subscription
    return formatTemplate(subscriptionTemplate, {
      contract_id: "92837401",
      status: "ACTIVE",
      next_billing_date: new Date().toLocaleDateString(),
      admin_url: "#",
    });
  };

  // Safe HTML parser for Telegram-like output
  const renderTelegramHTML = (text: string) => {
    const escaped = text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

    const parsed = escaped
      .replace(/&lt;b&gt;([\s\S]*?)&lt;\/b&gt;/gi, "<strong>$1</strong>")
      .replace(/&lt;strong&gt;([\s\S]*?)&lt;\/strong&gt;/gi, "<strong>$1</strong>")
      .replace(/&lt;i&gt;([\s\S]*?)&lt;\/i&gt;/gi, "<em>$1</em>")
      .replace(/&lt;em&gt;([\s\S]*?)&lt;\/em&gt;/gi, "<em>$1</em>")
      .replace(/&lt;code&gt;([\s\S]*?)&lt;\/code&gt;/gi, "<code style='background: rgba(0,0,0,0.06); padding: 2px 4px; border-radius: 3px; font-family: monospace; font-size: 12px;'>$1</code>")
      .replace(/&lt;a\s+href=["']([^"']*)["']&gt;([\s\S]*?)&lt;\/a&gt;/gi, "<span style='color: #2f8cc9; text-decoration: underline; cursor: pointer;'>$2</span>")
      .replace(/\n/g, "<br />");

    return <span dangerouslySetInnerHTML={{ __html: parsed }} />;
  };

  const getVariablesHelp = () => {
    switch (activeTab) {
      case "order":
        return [
          { token: "{order_name}", desc: "The name of the order (e.g. #1052)" },
          { token: "{customer_name}", desc: "Customer's full name" },
          { token: "{customer_email}", desc: "Customer's email address" },
          { token: "{total_price}", desc: "Total price of the order" },
          { token: "{currency}", desc: "Shop currency code (e.g. USD)" },
          { token: "{items}", desc: "List of purchased items" },
          { token: "{admin_url}", desc: "Direct link to the order in Shopify Admin" },
        ];
      case "customer":
        return [
          { token: "{customer_name}", desc: "Customer's full name" },
          { token: "{customer_email}", desc: "Customer's email address" },
          { token: "{customer_phone}", desc: "Customer's phone number" },
          { token: "{customer_country}", desc: "Customer's billing/default country" },
          { token: "{admin_url}", desc: "Direct link to the customer in Shopify Admin" },
        ];
      case "consent":
        return [
          { token: "{email}", desc: "Subscriber's email address" },
          { token: "{status}", desc: "Marketing consent status (e.g. subscribed)" },
          { token: "{opt_in_level}", desc: "Opt-in level (e.g. single_opt_in)" },
          { token: "{admin_url}", desc: "Direct link to customer profile in Shopify Admin" },
        ];
      case "subscription":
        return [
          { token: "{contract_id}", desc: "Subscription Contract ID" },
          { token: "{status}", desc: "Status of the subscription (e.g. ACTIVE)" },
          { token: "{next_billing_date}", desc: "Next scheduled billing date" },
          { token: "{admin_url}", desc: "Direct link to the subscription contract in Shopify Admin" },
        ];
    }
  };

  const isSaving = fetcher.state === "submitting";

  return (
    <s-page heading="Telegram Message Templates">
      <s-stack direction="block" gap="base">
        {/* Style block for our custom interactive dashboard UI */}
        <style dangerouslySetInnerHTML={{
          __html: `
          .tab-bar {
            display: flex;
            gap: 4px;
            border-bottom: 1px solid #e1e3e5;
            margin-bottom: 20px;
          }
          .tab-btn {
            background: none;
            border: none;
            padding: 10px 16px;
            font-size: 14px;
            font-weight: 500;
            color: #6d7175;
            cursor: pointer;
            border-bottom: 2px solid transparent;
            transition: all 0.2s ease;
          }
          .tab-btn:hover {
            color: #1a1a1a;
            background-color: #f6f6f7;
            border-radius: 4px 4px 0 0;
          }
          .tab-btn.active {
            color: #008060;
            border-bottom: 2px solid #008060;
            font-weight: 600;
          }
          .editor-textarea {
            width: 100%;
            height: 180px;
            padding: 12px;
            border: 1px solid #c9cccf;
            border-radius: 8px;
            font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
            font-size: 13px;
            line-height: 1.5;
            resize: vertical;
            outline: none;
            transition: border-color 0.2s ease;
            background-color: #fff;
            color: #1f2124;
          }
          .editor-textarea:focus {
            border-color: #008060;
            box-shadow: 0 0 0 1px #008060;
          }
          .variable-tag {
            background-color: #f1f2f4;
            border: 1px solid #e1e3e5;
            border-radius: 4px;
            padding: 2px 6px;
            font-family: monospace;
            font-size: 12px;
            color: #202223;
            cursor: pointer;
            user-select: all;
            display: inline-block;
          }
          .variable-tag:hover {
            background-color: #e4e6e8;
          }
          .variables-table {
            width: 100%;
            border-collapse: collapse;
            margin-top: 12px;
          }
          .variables-table th, .variables-table td {
            text-align: left;
            padding: 8px;
            border-bottom: 1px solid #f1f2f4;
            font-size: 13px;
          }
          .variables-table th {
            color: #6d7175;
            font-weight: 500;
          }
          .tg-preview-container {
            background: #e7ebf0;
            background-image: radial-gradient(#d5dbe2 1px, transparent 0);
            background-size: 12px 12px;
            border-radius: 12px;
            padding: 16px;
            border: 1px solid #dcdfe3;
            box-shadow: inset 0 2px 4px rgba(0,0,0,0.03);
            margin-top: 10px;
          }
          .tg-bubble {
            background: #ffffff;
            border-radius: 12px 12px 12px 2px;
            padding: 10px 14px;
            max-width: 90%;
            box-shadow: 0 1px 2px rgba(0,0,0,0.08), 0 1px 1px rgba(0,0,0,0.05);
            font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
            font-size: 13.5px;
            color: #000000;
            line-height: 1.45;
            position: relative;
            word-wrap: break-word;
          }
          .tg-time {
            font-size: 9px;
            color: #8c9094;
            text-align: right;
            margin-top: 6px;
            margin-bottom: -4px;
            user-select: none;
          }
          .tg-header {
            display: flex;
            align-items: center;
            gap: 8px;
            margin-bottom: 12px;
            padding-bottom: 8px;
            border-bottom: 1px solid #d3d9e0;
          }
          .tg-bot-avatar {
            width: 28px;
            height: 28px;
            background-color: #2fa6de;
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            color: white;
            font-weight: bold;
            font-size: 12px;
            font-family: sans-serif;
          }
          .tg-bot-info {
            display: flex;
            flex-direction: column;
          }
          .tg-bot-name {
            font-size: 13px;
            font-weight: 600;
            color: #243443;
          }
          .tg-bot-status {
            font-size: 10px;
            color: #697887;
          }
        ` }} />

        {isSavedBanner && (
          <s-banner tone="success" heading={fetcher.data?.message ?? "Saved successfully!"} />
        )}

        {/* Tab selection */}
        <div className="tab-bar">
          <button
            type="button"
            className={`tab-btn ${activeTab === "order" ? "active" : ""}`}
            onClick={() => setActiveTab("order")}
          >
            New Orders
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "customer" ? "active" : ""}`}
            onClick={() => setActiveTab("customer")}
          >
            New Customers
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "consent" ? "active" : ""}`}
            onClick={() => setActiveTab("consent")}
          >
            Email Subscribers
          </button>
          <button
            type="button"
            className={`tab-btn ${activeTab === "subscription" ? "active" : ""}`}
            onClick={() => setActiveTab("subscription")}
          >
            Subscriptions
          </button>
        </div>

        <s-section heading="Template Editor">
          <s-paragraph>
            Customize the message body sent to your Telegram bot. You can use standard Telegram HTML tags such as <code>&lt;b&gt;bold&lt;/b&gt;</code>, <code>&lt;i&gt;italic&lt;/i&gt;</code>, <code>&lt;code&gt;monospace&lt;/code&gt;</code>, and <code>&lt;a href="..."&gt;links&lt;/a&gt;</code>.
          </s-paragraph>

          <s-box padding="base">
            <s-stack direction="block" gap="base">
              {activeTab === "order" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "13px", fontWeight: "600", color: "#202223" }}>Order Template</label>
                  <textarea
                    className="editor-textarea"
                    value={orderTemplate}
                    onChange={(e) => setOrderTemplate(e.target.value)}
                    placeholder="Enter order message template..."
                  />
                </div>
              )}

              {activeTab === "customer" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "13px", fontWeight: "600", color: "#202223" }}>Customer Template</label>
                  <textarea
                    className="editor-textarea"
                    value={customerTemplate}
                    onChange={(e) => setCustomerTemplate(e.target.value)}
                    placeholder="Enter customer message template..."
                  />
                </div>
              )}

              {activeTab === "consent" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "13px", fontWeight: "600", color: "#202223" }}>Email Subscriber Template</label>
                  <textarea
                    className="editor-textarea"
                    value={consentTemplate}
                    onChange={(e) => setConsentTemplate(e.target.value)}
                    placeholder="Enter newsletter subscription message template..."
                  />
                </div>
              )}

              {activeTab === "subscription" && (
                <div style={{ display: "flex", flexDirection: "column", gap: "6px" }}>
                  <label style={{ fontSize: "13px", fontWeight: "600", color: "#202223" }}>Subscription Template</label>
                  <textarea
                    className="editor-textarea"
                    value={subscriptionTemplate}
                    onChange={(e) => setSubscriptionTemplate(e.target.value)}
                    placeholder="Enter subscription contract message template..."
                  />
                </div>
              )}

              <s-stack direction="inline" gap="base">
                <s-button onClick={handleSave} {...(isSaving ? { loading: true } : {})}>
                  Save Template
                </s-button>
                <s-button onClick={handleResetDefault} variant="secondary">
                  Reset to Default
                </s-button>
              </s-stack>
            </s-stack>
          </s-box>
        </s-section>

        <s-section heading="Available Placeholders">
          <s-paragraph>
            Click a placeholder to copy it and paste it into your template editor.
          </s-paragraph>
          <s-box padding="base">
            <table className="variables-table">
              <thead>
                <tr>
                  <th style={{ width: "30%" }}>Placeholder</th>
                  <th>Description</th>
                </tr>
              </thead>
              <tbody>
                {getVariablesHelp()?.map((item) => (
                  <tr key={item.token}>
                    <td>
                      <span
                        className="variable-tag"
                        onClick={() => {
                          navigator.clipboard.writeText(item.token);
                        }}
                        title="Click to copy"
                      >
                        {item.token}
                      </span>
                    </td>
                    <td style={{ color: "#4f5357" }}>{item.desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </s-box>
        </s-section>
      </s-stack>

      {/* Right side live preview mock */}
      <s-section slot="aside" heading="Live Telegram Preview">
        <s-paragraph>
          See how the notification will look when received by your Telegram bot.
        </s-paragraph>

        <div className="tg-preview-container">
          <div className="tg-header">
            <div className="tg-bot-avatar">🤖</div>
            <div className="tg-bot-info">
              <span className="tg-bot-name">Store Notifier Bot</span>
              <span className="tg-bot-status">bot</span>
            </div>
          </div>

          <div className="tg-bubble">
            {renderTelegramHTML(getPreviewText())}
            <div className="tg-time">
              {new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </div>
          </div>
        </div>
      </s-section>
    </s-page>
  );
}
