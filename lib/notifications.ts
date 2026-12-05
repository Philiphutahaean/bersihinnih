interface NotificationPayload {
  phone: string;
  bookingNumber: string;
  message: string;
}

/**
 * Non-blocking WhatsApp / webhook notifier.
 * Safely no-ops if WHATSAPP_WEBHOOK_URL is not configured.
 */
export async function sendOrderNotification(payload: NotificationPayload) {
  const webhookUrl = process.env.WHATSAPP_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    return { sent: false as const, reason: "not_configured" as const };
  }

  const token = process.env.WHATSAPP_API_TOKEN?.trim();

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify(payload),
    });

    return { sent: response.ok, status: response.status };
  } catch (error) {
    console.warn("Notification dispatch failed:", error);
    return { sent: false as const, reason: "network_error" as const };
  }
}
