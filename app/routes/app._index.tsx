import { useState, useEffect } from "react";
import type {
  ActionFunctionArgs,
  HeadersFunction,
  LoaderFunctionArgs,
} from "react-router";
import { useFetcher, useLoaderData } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";
import { authenticate } from "../shopify.server";
import { boundary } from "@shopify/shopify-app-react-router/server";
import db from "../db.server";

export const loader = async ({ request }: LoaderFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;

  const settings = await db.telegramSettings.findUnique({
    where: { shop },
  });

  return { shop, settings };
};

export const action = async ({ request }: ActionFunctionArgs) => {
  const { session } = await authenticate.admin(request);
  const shop = session.shop;
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "save") {
    const botToken = formData.get("botToken") as string;
    const chatId = formData.get("chatId") as string;
    const notifyOnOrder = formData.get("notifyOnOrder") === "true";
    const notifyOnCustomer = formData.get("notifyOnCustomer") === "true";
    const notifyOnSubscription = formData.get("notifyOnSubscription") === "true";

    const settings = await db.telegramSettings.upsert({
      where: { shop },
      update: { botToken, chatId, notifyOnOrder, notifyOnCustomer, notifyOnSubscription },
      create: { shop, botToken, chatId, notifyOnOrder, notifyOnCustomer, notifyOnSubscription },
    });

    return { success: true, message: "Settings saved successfully! 🎉", settings };
  }

  if (intent === "test") {
    const botToken = formData.get("botToken") as string;
    const chatId = formData.get("chatId") as string;

    if (!botToken || !chatId) {
      return { success: false, message: "Bot Token and Chat ID are required for testing." };
    }

    try {
      const response = await fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: chatId,
          text: `<b>Test Message</b>\n\nYour Shopify Telegram Notification Bot is configured successfully for <i>${shop}</i>! 🎉`,
          parse_mode: "HTML",
        }),
      });

      const resJson = (await response.json()) as { ok: boolean; description?: string };
      if (resJson.ok) {
        return { success: true, message: "Test notification sent successfully! Check Telegram." };
      } else {
        return { success: false, message: `Telegram Error: ${resJson.description || "Unknown error"}` };
      }
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return { success: false, message: `Network Error: ${errorMessage}` };
    }
  }

  return null;
};

export default function Index() {
  const { settings } = useLoaderData<typeof loader>();
  const fetcher = useFetcher<typeof action>();
  const shopify = useAppBridge();

  const [botToken, setBotToken] = useState(settings?.botToken || "");
  const [chatId, setChatId] = useState(settings?.chatId || "");
  const [notifyOnOrder, setNotifyOnOrder] = useState(settings?.notifyOnOrder ?? true);
  const [notifyOnCustomer, setNotifyOnCustomer] = useState(settings?.notifyOnCustomer ?? true);
  const [notifyOnSubscription, setNotifyOnSubscription] = useState(settings?.notifyOnSubscription ?? true);

  const isSaving = fetcher.state !== "idle" && fetcher.formData?.get("intent") === "save";
  const isTesting = fetcher.state !== "idle" && fetcher.formData?.get("intent") === "test";

  useEffect(() => {
    if (fetcher.data?.message) {
      shopify.toast.show(fetcher.data.message);
    }
  }, [fetcher.data, shopify]);

  const handleSave = () => {
    fetcher.submit(
      {
        intent: "save",
        botToken,
        chatId,
        notifyOnOrder: String(notifyOnOrder),
        notifyOnCustomer: String(notifyOnCustomer),
        notifyOnSubscription: String(notifyOnSubscription),
      },
      { method: "POST" }
    );
  };

  const handleTest = () => {
    fetcher.submit(
      {
        intent: "test",
        botToken,
        chatId,
      },
      { method: "POST" }
    );
  };

  return (
    <s-page heading="Telegram Notifications Setup">
      <s-stack direction="block" gap="base">
        {/* Styled classes for the status dashboard */}
        <style dangerouslySetInnerHTML={{ __html: `
          .status-card-grid {
            display: grid;
            grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
            gap: 16px;
            margin-top: 12px;
            margin-bottom: 12px;
          }
          .status-card {
            background-color: #ffffff;
            border: 1px solid #e1e3e5;
            border-radius: 8px;
            padding: 16px;
            display: flex;
            flex-direction: column;
            justify-content: space-between;
            box-shadow: 0 1px 2px rgba(0,0,0,0.03);
          }
          .status-badge {
            align-self: flex-start;
            display: inline-flex;
            align-items: center;
            padding: 2px 8px;
            border-radius: 12px;
            font-size: 11px;
            font-weight: 600;
            margin-bottom: 8px;
          }
          .status-badge.active {
            background-color: #e2f9ec;
            color: #008060;
          }
          .status-badge.inactive {
            background-color: #f1f2f4;
            color: #6d7175;
          }
          .status-title {
            font-weight: 600;
            font-size: 14px;
            color: #202223;
            margin-bottom: 4px;
          }
          .status-desc {
            font-size: 12.5px;
            color: #6d7175;
            line-height: 1.4;
          }
          .promo-button {
            display: inline-flex;
            align-items: center;
            background-color: #008060;
            color: #ffffff;
            text-decoration: none;
            padding: 8px 16px;
            border-radius: 6px;
            font-size: 13.5px;
            font-weight: 500;
            transition: background-color 0.2s ease;
            box-shadow: 0 1px 3px rgba(0,0,0,0.05);
            border: none;
            cursor: pointer;
          }
          .promo-button:hover {
            background-color: #006e52;
          }
        ` }} />

        {fetcher.data?.message && (
          <s-banner
            tone={fetcher.data.success ? "success" : "critical"}
            heading={fetcher.data.message}
          />
        )}

        <s-section heading="Bot Credentials">
          <s-paragraph>
            Configure the API token and the recipient Chat ID for your Telegram bot. We highly recommend using a dedicated bot for shop alerts.
          </s-paragraph>
          <s-box padding="base">
            <s-stack direction="block" gap="base">
              <s-password-field
                name="botToken"
                label="Telegram Bot Token"
                details="The API token received from @BotFather"
                value={botToken}
                onInput={(e) => setBotToken(e.currentTarget.value)}
                autocomplete="off"
              />
              <s-text-field
                name="chatId"
                label="Telegram Chat ID"
                details="Target Chat ID (e.g. 123456789 or @channelname)"
                value={chatId}
                onInput={(e) => setChatId(e.currentTarget.value)}
                autocomplete="off"
              />
            </s-stack>
          </s-box>
        </s-section>

        <s-section heading="Notification Toggles">
          <s-paragraph>
            Select which store events should trigger a Telegram message to your bot.
          </s-paragraph>
          <s-box padding="base">
            <s-stack direction="block" gap="base">
              <s-checkbox
                name="notifyOnOrder"
                label="Notify when a new Order is created"
                checked={notifyOnOrder}
                onChange={(e) => setNotifyOnOrder(e.currentTarget.checked)}
              />
              <s-checkbox
                name="notifyOnCustomer"
                label="Notify when a new Customer is registered or subscribes to marketing"
                checked={notifyOnCustomer}
                onChange={(e) => setNotifyOnCustomer(e.currentTarget.checked)}
              />
              <s-checkbox
                name="notifyOnSubscription"
                label="Notify when a new Subscription contract is initiated"
                checked={notifyOnSubscription}
                onChange={(e) => setNotifyOnSubscription(e.currentTarget.checked)}
              />
            </s-stack>
          </s-box>
        </s-section>

        <s-section heading="Customize Messages">
          <s-paragraph>
            Custom templates allow you to define what details are sent to Telegram, including currency, customer contact details, items list, and HTML formatting.
          </s-paragraph>
          <s-box padding="base">
            <s-stack direction="inline" gap="base">
              <a href="/app/templates" className="promo-button">
                Edit Message Templates
              </a>
            </s-stack>
          </s-box>
        </s-section>

        <s-section heading="Connection & Webhook Status">
          <s-paragraph>
            Below is the current state of Shopify events configured for your Telegram bot. Ensure credentials are saved to activate notifications.
          </s-paragraph>
          
          <div className="status-card-grid">
            <div className="status-card">
              <div className="status-badge active">✓ Active</div>
              <div>
                <div className="status-title">New Order Alert</div>
                <div className="status-desc">Monitors order creation. Sent via <code>orders/create</code> webhook.</div>
              </div>
            </div>
            
            <div className="status-card">
              <div className="status-badge active">✓ Active</div>
              <div>
                <div className="status-title">Customer Signup Alert</div>
                <div className="status-desc">Monitors new customer registrations. Sent via <code>customers/create</code> webhook.</div>
              </div>
            </div>

            <div className="status-card">
              <div className="status-badge active">✓ Active</div>
              <div>
                <div className="status-title">Newsletter subscriber</div>
                <div className="status-desc">Monitors marketing emails consent changes. Sent via <code>customers_email_marketing_consent/update</code> webhook.</div>
              </div>
            </div>

            <div className="status-card">
              <div className="status-badge active">✓ Active</div>
              <div>
                <div className="status-title">Subscription Contract Alert</div>
                <div className="status-desc">Monitors recurring product subscriptions. Sent via <code>subscription_contracts/create</code> webhook.</div>
              </div>
            </div>
          </div>
        </s-section>

        <s-section>
          <s-box padding="base">
            <s-stack direction="inline" gap="base">
              <s-button
                onClick={handleSave}
                {...(isSaving ? { loading: true } : {})}
              >
                Save Settings
              </s-button>
              <s-button
                onClick={handleTest}
                {...(isTesting ? { loading: true } : {})}
                variant="secondary"
                disabled={!botToken || !chatId}
              >
                Send Test Message
              </s-button>
            </s-stack>
          </s-box>
        </s-section>
      </s-stack>

      <s-section slot="aside" heading="Setup Instructions">
        <s-paragraph>
          <b>1. Create a Telegram Bot</b><br />
          Open Telegram, search for <b>@BotFather</b> and send <code>/newbot</code>. Follow the prompts and copy the token.
        </s-paragraph>
        <s-paragraph>
          <b>2. Obtain your Chat ID</b><br />
          Start a chat with your new bot. Then, search for <b>@userinfobot</b> or <b>@GetMyChatID_Bot</b> on Telegram and send a message. Copy the Chat ID numbers.
        </s-paragraph>
        <s-paragraph>
          <b>3. Channels &amp; Groups</b><br />
          If you want to receive alerts in a channel or group, add the bot as an administrator and enter the channel/group Chat ID.
        </s-paragraph>
      </s-section>
    </s-page>
  );
}

export const headers: HeadersFunction = (headersArgs) => {
  return boundary.headers(headersArgs);
};
