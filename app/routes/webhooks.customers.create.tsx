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

  if (!settings || !settings.botToken || !settings.chatId || !settings.notifyOnCustomer) {
    console.log(`Telegram notifications not configured or disabled for ${shop}`);
    return new Response();
  }

  // Format customer notification message
  const customerName = `${payload.first_name || ""} ${payload.last_name || ""}`.trim() || "N/A";
  const customerEmail = payload.email || "No email provided";
  const customerPhone = payload.phone || "No phone provided";
  const customerCountry = payload.default_address?.country || "N/A";

  const variables = {
    customer_name: customerName,
    customer_email: customerEmail,
    customer_phone: customerPhone,
    customer_country: customerCountry,
    admin_url: `https://admin.shopify.com/store/${shop.split(".")[0]}/customers/${payload.id}`,
  };

  const message = formatTemplate(settings.customerTemplate, variables);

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
      console.log(`Telegram notification sent successfully for customer ${customerName}`);
    }
  } catch (error) {
    console.error("Error sending Telegram notification:", error);
  }

  return new Response();
};
