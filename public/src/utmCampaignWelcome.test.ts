import { describe, expect, it } from "vitest";
import {
  getUtmCampaignWelcomeMessage,
  SUPPORTED_UTM_CAMPAIGN_IDS,
  UTM_CAMPAIGN_WELCOME
} from "./utmCampaignWelcome";

describe("getUtmCampaignWelcomeMessage", () => {
  it("returns message for known campaign", () => {
    expect(getUtmCampaignWelcomeMessage("cz_firmy_2026")).toBe(UTM_CAMPAIGN_WELCOME.cz_firmy_2026);
    expect(getUtmCampaignWelcomeMessage("cz_zakaznici_rm_2026")).toBe(
      UTM_CAMPAIGN_WELCOME.cz_zakaznici_rm_2026
    );
  });

  it("trims campaign id", () => {
    expect(getUtmCampaignWelcomeMessage("  cz_firmy_2026  ")).toBe(UTM_CAMPAIGN_WELCOME.cz_firmy_2026);
  });

  it("returns null for unknown or empty", () => {
    expect(getUtmCampaignWelcomeMessage("unknown_campaign")).toBeNull();
    expect(getUtmCampaignWelcomeMessage("")).toBeNull();
    expect(getUtmCampaignWelcomeMessage(null)).toBeNull();
    expect(getUtmCampaignWelcomeMessage(undefined)).toBeNull();
  });

  it("every entry in UTM_CAMPAIGN_WELCOME resolves to a non-empty string", () => {
    for (const campaign of SUPPORTED_UTM_CAMPAIGN_IDS) {
      const msg = getUtmCampaignWelcomeMessage(campaign);
      expect(msg, campaign).toBeTruthy();
      expect(msg!.length).toBeGreaterThan(10);
    }
  });

  it("SUPPORTED_UTM_CAMPAIGN_IDS matches map keys", () => {
    expect(SUPPORTED_UTM_CAMPAIGN_IDS).toEqual(Object.keys(UTM_CAMPAIGN_WELCOME));
  });
});
