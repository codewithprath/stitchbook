export type SendWhatsAppResult = {
  ok: boolean;
  messageId?: string;
  error?: string;
};

export interface WhatsAppProvider {
  readonly name: string;
  sendMessage(toPhone: string, text: string): Promise<SendWhatsAppResult>;
}

export function isAutoWhatsAppEnabled(): boolean {
  return process.env.ENABLE_AUTO_WHATSAPP === "true";
}

class NoopWhatsAppProvider implements WhatsAppProvider {
  readonly name = "noop";

  async sendMessage(): Promise<SendWhatsAppResult> {
    return {
      ok: false,
      error:
        "Automatic WhatsApp sending is disabled (ENABLE_AUTO_WHATSAPP is off).",
    };
  }
}

class EnvConfiguredWhatsAppProvider implements WhatsAppProvider {
  readonly name = "env-provider";

  async sendMessage(
    toPhone: string,
    text: string
  ): Promise<SendWhatsAppResult> {
    const apiKey = process.env.WHATSAPP_PROVIDER_API_KEY;
    const phoneId = process.env.WHATSAPP_PROVIDER_PHONE_ID;
    const baseUrl = process.env.WHATSAPP_PROVIDER_BASE_URL;

    if (!apiKey || !phoneId || !baseUrl) {
      return {
        ok: false,
        error:
          "WhatsApp provider environment variables are not configured yet.",
      };
    }

    // Provider integration point: replace with paid provider HTTP call when enabled.
    void toPhone;
    void text;
    return {
      ok: false,
      error: "Provider adapter stub — integrate paid provider endpoint here.",
    };
  }
}

/**
 * Returns the active WhatsApp provider behind the ENABLE_AUTO_WHATSAPP feature flag.
 */
export function getWhatsAppProvider(): WhatsAppProvider {
  if (!isAutoWhatsAppEnabled()) {
    return new NoopWhatsAppProvider();
  }
  return new EnvConfiguredWhatsAppProvider();
}

