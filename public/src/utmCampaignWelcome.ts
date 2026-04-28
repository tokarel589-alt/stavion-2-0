/**
 * Vazba `utm_campaign` → uvítací text na landing (Meta reklamy). Pouze čeština.
 * Rozšíření: dopiš klíč i zprávu sem a ověř v `utmCampaignWelcome.test.ts`.
 */
export const UTM_CAMPAIGN_WELCOME = {
  cz_firmy_2026:
    "Vítejte — tady začíná přehled nad zakázkami, dokumenty a týmem v jedné aplikaci.",
  cz_zakaznici_2026: "Vítejte — projděte si firmy v ekosystému Stavion podle oboru a místa.",
  cz_firmy_rm_2026:
    "Vrátili jste se — dokončete přechod na jednu platformu, ať přestanete lovit soubory napříč projekty.",
  cz_zakaznici_rm_2026: "Ještě hledáte firmu? Pokračujte přímo ve výpisu níže."
} as const satisfies Record<string, string>;

export type UtmCampaignId = keyof typeof UTM_CAMPAIGN_WELCOME;

/** Klíče z `UTM_CAMPAIGN_WELCOME` (pořadí = pořadí vlastností v objektu). Lidský přehled v `docs/GO-LIVE-CS.md`. */
export const SUPPORTED_UTM_CAMPAIGN_IDS: readonly UtmCampaignId[] = Object.freeze(
  Object.keys(UTM_CAMPAIGN_WELCOME) as UtmCampaignId[]
);

export const UTM_BANNER_DISMISS_KEY = "stavion_utm_banner_dismiss_campaign";

export function getUtmCampaignWelcomeMessage(campaign: string | null | undefined): string | null {
  const key = campaign?.trim();
  if (!key) {
    return null;
  }
  if (!(key in UTM_CAMPAIGN_WELCOME)) {
    return null;
  }
  return UTM_CAMPAIGN_WELCOME[key as UtmCampaignId];
}
