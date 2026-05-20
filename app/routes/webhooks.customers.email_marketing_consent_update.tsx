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

  const consentState = payload.email_marketing_consent?.state;

  // We only notify when the customer subscribes (gets subscribed)
  if (consentState !== "subscribed") {
    console.log(`Consent state is '${consentState}' (not 'subscribed'). Skipping Telegram notification.`);
    return new Response();
  }

  const email = payload.email_address || "No email provided";
  const optInLevel = payload.email_marketing_consent?.opt_in_level || "N/A";

  const variables = {
    email,
    status: consentState,
    opt_in_level: optInLevel,
    admin_url: `https://admin.shopify.com/store/${shop.split(".")[0]}/customers/${payload.customer_id}`,
  };

  const message = formatTemplate(settings.consentTemplate, variables);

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
      console.log(`Telegram notification sent successfully for email subscriber: ${email}`);
    }
  } catch (error) {
    console.error("Error sending Telegram notification:", error);
  }

  return new Response();
};
