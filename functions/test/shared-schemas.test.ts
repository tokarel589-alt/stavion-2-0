import { describe, expect, it } from "vitest";
import {
  AdminGetPublicLeadMetricsRequestSchema,
  AdminListPublicLeadsRequestSchema,
  AdminPromotePublicLeadToOrgLeadRequestSchema,
  AdminUpdatePublicLeadStatusRequestSchema,
  AcceptInviteRequestSchema,
  CreateCheckoutSessionRequestSchema,
  CreateInvoiceRequestSchema,
  CreateDiaryEntryRequestSchema,
  CreateProtocolEntryRequestSchema,
  CreateWorkLogRequestSchema,
  CreateLeadRequestSchema,
  GetPublicCompanyDetailRequestSchema,
  InviteMemberRequestSchema,
  ListPublicCompaniesRequestSchema,
  SubmitPublicLeadRequestSchema,
  UpdatePublicCompanyProfileRequestSchema
} from "@stavion/shared";

describe("shared schemas", () => {
  it("validates lead payload", () => {
    const parsed = CreateLeadRequestSchema.parse({
      orgId: "org_12345678",
      title: "Rekonstrukce bytu",
      customerName: "Jan Novak"
    });
    expect(parsed.title).toBe("Rekonstrukce bytu");
  });

  it("validates diary entry payload", () => {
    const parsed = CreateDiaryEntryRequestSchema.parse({
      orgId: "org_12345678",
      projectId: "proj_12345678",
      body: "Kontrola bednění a potvrzení materiálu.",
      occurredOn: "2026-04-27"
    });
    expect(parsed.body).toContain("bednění");
  });

  it("rejects invalid diary occurredOn", () => {
    expect(() =>
      CreateDiaryEntryRequestSchema.parse({
        orgId: "org_12345678",
        projectId: "proj_12345678",
        body: "Text",
        occurredOn: "27.4.2026"
      })
    ).toThrow();
  });

  it("validates protocol entry payload", () => {
    const parsed = CreateProtocolEntryRequestSchema.parse({
      orgId: "org_12345678",
      projectId: "proj_12345678",
      title: "Předání stavby",
      kind: "handover",
      occurredOn: "2026-04-27"
    });
    expect(parsed.kind).toBe("handover");
  });

  it("validates work log payload", () => {
    const parsed = CreateWorkLogRequestSchema.parse({
      orgId: "org_12345678",
      projectId: "proj_12345678",
      description: "Montáž oken",
      durationMinutes: 180,
      workedDate: "2026-04-28"
    });
    expect(parsed.durationMinutes).toBe(180);
  });

  it("rejects invalid invoice amount", () => {
    expect(() =>
      CreateInvoiceRequestSchema.parse({
        orgId: "org_12345678",
        projectId: "proj_12345678",
        issueDate: "2026-04-20",
        dueDate: "2026-04-30",
        amountCzk: 0,
        vatRate: 21
      })
    ).toThrow();
  });

  it("rejects owner invite role", () => {
    expect(() =>
      InviteMemberRequestSchema.parse({
        orgId: "org_12345678",
        email: "owner@example.com",
        role: "owner"
      })
    ).toThrow();
  });

  it("accepts checkout payload with legacy company profile fields", () => {
    const parsed = CreateCheckoutSessionRequestSchema.parse({
      orgId: "firma_123",
      companyName: "Stavion Firma",
      contactName: "Jan Novak",
      companyEmail: "jan@example.com",
      ownerUid: "uid_123456",
      priceId: "price_123456",
      successUrl: "https://stavion.cz/success",
      cancelUrl: "https://stavion.cz/cancel",
      registrationData: {
        company: {
          ico: "12345678",
          dic: "CZ12345678",
          phone: "+420777123456",
          website: "https://stavion.cz",
          about: "Kompletni stavebni sluzby"
        }
      }
    });
    expect(parsed.orgId).toBe("firma_123");
  });

  it("validates accept invite", () => {
    const p = AcceptInviteRequestSchema.parse({ orgId: "firma1", inviteId: "abc-123-invite" });
    expect(p.inviteId).toBe("abc-123-invite");
  });

  it("rejects checkout payload with invalid orgId format", () => {
    expect(() =>
      CreateCheckoutSessionRequestSchema.parse({
        orgId: "Firma !!!",
        companyName: "Stavion Firma",
        companyEmail: "jan@example.com",
        ownerUid: "uid_123456",
        priceId: "price_123456",
        successUrl: "https://stavion.cz/success",
        cancelUrl: "https://stavion.cz/cancel"
      })
    ).toThrow();
  });

  it("validates public lead payload", () => {
    const parsed = SubmitPublicLeadRequestSchema.parse({
      companyName: "Stavitel CZ",
      contactName: "Petr Svoboda",
      email: "petr@stavitel.cz",
      phone: "+420777123456",
      message: "Máme zájem o nasazení systému pro 15 lidí.",
      consent: true
    });
    expect(parsed.consent).toBe(true);
  });

  it("validates admin list public leads request", () => {
    const parsed = AdminListPublicLeadsRequestSchema.parse({
      limit: 20,
      status: "new",
      riskLevel: "medium",
      cursorLeadId: "lead_123456"
    });
    expect(parsed.limit).toBe(20);
  });

  it("validates admin update public lead status request", () => {
    const parsed = AdminUpdatePublicLeadStatusRequestSchema.parse({
      leadId: "lead_123456",
      status: "qualified",
      note: "Telefonicky potvrzeno, chce demo.",
      requestId: "req_20260427_abcdef12"
    });
    expect(parsed.status).toBe("qualified");
  });

  it("validates admin lead metrics request", () => {
    const parsed = AdminGetPublicLeadMetricsRequestSchema.parse({ days: 14 });
    expect(parsed.days).toBe(14);
  });

  it("validates admin promote public lead request", () => {
    const parsed = AdminPromotePublicLeadToOrgLeadRequestSchema.parse({
      leadId: "lead_123456",
      orgId: "firma_123",
      title: "Poptavka - Rekonstrukce bytu",
      notes: "Prioritni klient"
    });
    expect(parsed.orgId).toBe("firma_123");
  });

  it("validates public company list query", () => {
    const parsed = ListPublicCompaniesRequestSchema.parse({
      limit: "6",
      trade: "Rekonstrukce",
      location: "Praha"
    });
    expect(parsed.limit).toBe(6);
  });

  it("validates public company detail query", () => {
    const parsed = GetPublicCompanyDetailRequestSchema.parse({
      slug: "stavitel-praha"
    });
    expect(parsed.slug).toBe("stavitel-praha");
  });

  it("validates enriched public company profile fields", () => {
    const parsed = UpdatePublicCompanyProfileRequestSchema.parse({
      orgId: "firma_123",
      slug: "stavitel-praha",
      headline: "Rekonstrukce a realizace",
      aboutShort: "Rodinna firma pro rekonstrukce bytu a domu.",
      locations: ["Praha", "Stredni Cechy"],
      trades: ["Rekonstrukce", "TZB"],
      certifications: ["ISO", "Cechem overeno"],
      partnerBadges: ["Hlavni partner"],
      referenceNote: "120+ realizaci za posledni roky",
      portfolioProjects: [
        {
          title: "Rekonstrukce bytu",
          location: "Praha 6",
          summary: "Kompletni realizace na klic"
        }
      ],
      galleryImageUrls: ["https://example.com/firma/fotka-1.jpg"],
      visibilityState: "draft"
    });
    expect(parsed.certifications).toHaveLength(2);
  });
});
