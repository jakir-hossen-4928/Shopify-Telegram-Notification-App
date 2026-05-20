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

  if (!settings || !settings.botToken || !settings.chatId || !settings.notifyOnOrder) {
    console.log(`Telegram notifications not configured or disabled for ${shop}`);
    return new Response();
  }

  // Format order notification message using template
  const orderName = payload.name || `#${payload.id}`;
  const totalAmount = payload.total_price_set?.shop_money?.amount || payload.total_price || "0.00";
  const currency = payload.total_price_set?.shop_money?.currency_code || payload.currency || "";
  
  const customerName = payload.customer
    ? `${payload.customer.first_name || ""} ${payload.customer.last_name || ""}`.trim()
    : "Guest Customer";
  const customerEmail = payload.customer?.email || "No email provided";
  
  const items = (payload.line_items || [])
    .map((item: { title: string; quantity: number }) => `• ${item.title} (x${item.quantity})`)
    .join("\n");

  const variables = {
    order_name: orderName,
    customer_name: customerName,
    customer_email: customerEmail,
    total_price: totalAmount,
    currency: currency,
    items: items || "No items",
    admin_url: `https://admin.shopify.com/store/${shop.split(".")[0]}/orders/${payload.id}`,
  };

  const message = formatTemplate(settings.orderTemplate, variables);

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
      console.log(`Telegram notification sent successfully for order ${orderName}`);
    }
  } catch (error) {
    console.error("Error sending Telegram notification:", error);
  }

  return new Response();
};
