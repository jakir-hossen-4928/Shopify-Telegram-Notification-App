import type { ActionFunctionArgs } from "react-router";
import { authenticate } from "../shopify.server";
import db from "../db.server";
import { formatTemplate } from "../utils.server";

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, payload, topic } = await authenticate.webhook(request);

  console.log(`Received ${topic} webhook for ${shop}`);

  // Fetch Telegram Settings for the shop
  const settings = await db.telegramSettings.findUnique({
    where: { shop },
  });

  if (!settings || !settings.botToken || !settings.chatId || !settings.notifyOnSubscription) {
    console.log(`Telegram notifications not configured or disabled for subscriptions on ${shop}`);
    return new Response();
  }

  const fullId = payload.id || "";
  const numericId = fullId.split("/").pop() || "";
  const status = payload.status || "N/A";
  const nextBillingDate = payload.next_billing_date
    ? new Date(payload.next_billing_date).toLocaleDateString()
    : "N/A";
  const adminUrl = `https://admin.shopify.com/store/${shop.split(".")[0]}/subscriptions/${numericId}`;

  const variables = {
    contract_id: numericId,
    status,
    next_billing_date: nextBillingDate,
    admin_url: adminUrl,
  };

  const message = formatTemplate(settings.subscriptionTemplate, variables);

  try {
    const response = await fetch(`https://api.telegram.org/bot${settings.botToken}/sendMessage`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        chat_id: settings.chatId,
        text: message,
        parse_mode: "HTML",
        disable_web_page_preview: true,
      }),
    });

    const resJson = (await response.json()) as { ok: boolean; description?: string };
    if (!resJson.ok) {
      console.error(`Failed to send Telegram notification: ${resJson.description}`);
    } else {
      console.log(`Telegram notification sent successfully for subscription contract: ${numericId}`);
    }
  } catch (error) {
    console.error("Error sending Telegram notification:", error);
  }

  return new Response();
};
