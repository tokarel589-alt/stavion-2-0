/** Barrel re-export — implementace jsou rozdělené podle čtení vs zápis admin veřejných leadů. */
export { makeAdminListPublicLeads, makeAdminGetPublicLeadMetrics } from "./publicLeadAdminReadCallables.js";
export { makeAdminUpdatePublicLeadStatus, makeAdminPromotePublicLeadToOrgLead } from "./publicLeadAdminWriteCallables.js";
