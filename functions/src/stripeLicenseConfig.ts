import { defineString } from "firebase-functions/params";
import { parseStripePriceLicenseMap, type StripePriceLicenseMap } from "./publicCompanyUtils.js";

const stripePriceLicenseMapJson = defineString("STAVION_STRIPE_PRICE_LICENSE_MAP", { default: "" });

export const getStripePriceLicenseMap = (): StripePriceLicenseMap =>
  parseStripePriceLicenseMap(stripePriceLicenseMapJson.value());
