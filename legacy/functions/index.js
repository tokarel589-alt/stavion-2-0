const { onRequest } = require("firebase-functions/v2/https");
const { defineSecret } = require("firebase-functions/params");
const admin = require("firebase-admin");
const nodemailer = require("nodemailer");

admin.initializeApp();

const db = admin.firestore();

/* =========================
   SECRETS
========================= */

const SMTP_HOST = defineSecret("SMTP_HOST");
const SMTP_PORT = defineSecret("SMTP_PORT");
const SMTP_USER = defineSecret("SMTP_USER");
const SMTP_PASS = defineSecret("SMTP_PASS");
const INVITE_API_KEY = defineSecret("INVITE_API_KEY");
const STRIPE_SECRET_KEY = defineSecret("STRIPE_SECRET_KEY");
const STRIPE_WEBHOOK_SECRET = defineSecret("STRIPE_WEBHOOK_SECRET");

/* =========================
   STRIPE PRICE IDS (LIVE)
========================= */

const PRICE_TO_PLAN = {
  price_1TEEcwJrQQ1CWTa6uKxSDUP5: "basic_monthly",
  price_1TEEcsJrQQ1CWTa6x3cUJeyT: "basic_yearly",
  price_1TEEctJrQQ1CWTa6Cos2cvhQ: "full_monthly",
  price_1TEEcwJrQQ1CWTa68zEUEA8n: "full_yearly",
  price_1TEEcsJrQQ1CWTa6Ph7P5Nr2: "preorder_yearly",
  price_1TEEcuJrQQ1CWTa6ys2OoEBA: "founder_yearly",
};

/* =========================
   HELPERS
========================= */

function setCors(req, res) {
  const origin = req.headers.origin || "*";
  res.set("Access-Control-Allow-Origin", origin);
  res.set("Vary", "Origin");
  res.set("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.set("Access-Control-Allow-Headers", "Content-Type, X-API-Key, Authorization");
}

function inferPlanKey(priceId) {
  return PRICE_TO_PLAN[priceId] || "unknown";
}

function unixToTimestamp(unixSeconds) {
  if (!unixSeconds) return null;
  return admin.firestore.Timestamp.fromMillis(unixSeconds * 1000);
}

function normalizeOrgId(value) {
  return String(value || "").trim().toLowerCase();
}

function sanitizeText(value, max = 200) {
  return String(value || "").trim().slice(0, max);
}

function sanitizeEmail(value) {
  return String(value || "").trim().toLowerCase();
}

function safeString(value, max = 500) {
  return String(value || "").trim().slice(0, max);
}

function safeNullable(value, max = 500) {
  const v = safeString(value, max);
  return v || null;
}

function sanitizeRegistrationData(input = {}) {
  const company = input.company || {};
  const owner = input.owner || {};
  const license = input.license || {};
  const invite = input.invite || {};

  const services = Array.isArray(company.services)
    ? company.services
        .map((item) => ({
          field: safeString(item?.field, 160),
          scopeMode: safeNullable(item?.scopeMode, 30),
          wholeCountry: !!item?.wholeCountry,
          regions: Array.isArray(item?.regions)
            ? item.regions.map((r) => safeString(r, 80)).filter(Boolean).slice(0, 20)
            : [],
          radiusKm:
            item?.radiusKm && !Number.isNaN(Number(item.radiusKm))
              ? Number(item.radiusKm)
              : null,
        }))
        .filter((item) => item.field)
    : [];

  return {
    company: {
      name: safeString(company.name, 160),
      ico: safeNullable(company.ico, 30),
      dic: safeNullable(company.dic, 40),
      brandName: safeNullable(company.brandName, 160),
      website: safeNullable(company.website, 300),
      phone: safeNullable(company.phone, 50),
      contactEmail: safeNullable(company.contactEmail, 160),
      bank: safeNullable(company.bank, 100),
      about: safeNullable(company.about, 3000),
      seat: {
        seatStreet: safeNullable(company?.seat?.seatStreet, 160),
        seatCp: safeNullable(company?.seat?.seatCp, 40),
        seatPsc: safeNullable(company?.seat?.seatPsc, 20),
        seatCity: safeNullable(company?.seat?.seatCity, 120),
        seatAddress: safeNullable(company?.seat?.seatAddress, 300),
      },
      departure: {
        city: safeNullable(company?.departure?.city, 120),
        zip: safeNullable(company?.departure?.zip, 20),
      },
      services,
    },
    owner: {
      name: safeNullable(owner.name, 160),
      email: safeNullable(owner.email, 160),
    },
    license: {
      plan: safeNullable(license.plan, 50),
      interval: safeNullable(license.interval, 50),
      founderHalfYears:
        license.founderHalfYears && !Number.isNaN(Number(license.founderHalfYears))
          ? Number(license.founderHalfYears)
          : null,
    },
    invite: {
      code: safeNullable(invite.code, 100),
    },
  };
}

async function findOrgBySubscriptionId(subscriptionId) {
  if (!subscriptionId) return null;

  const snap = await db
    .collection("orgs")
    .where("stripeSubscriptionId", "==", subscriptionId)
    .limit(1)
    .get();

  if (snap.empty) return null;
  return snap.docs[0].ref;
}

async function upsertBillingFields(orgId, data) {
  await db.collection("orgs").doc(orgId).set(
    {
      ...data,
      billingUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
    },
    { merge: true }
  );
}

async function emailExistsInAuth(email) {
  try {
    await admin.auth().getUserByEmail(email);
    return true;
  } catch (e) {
    if (e.code === "auth/user-not-found") return false;
    throw e;
  }
}

async function ensureOrgDoesNotExist(orgId) {
  const snap = await db.collection("orgs").doc(orgId).get();
  return !snap.exists;
}

/* =========================
   SEND INVITE EMAIL
========================= */

exports.sendInviteEmail = onRequest(
  {
    region: "europe-west1",
    secrets: [SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, INVITE_API_KEY],
  },
  async (req, res) => {
    try {
      setCors(req, res);

      if (req.method === "OPTIONS") return res.status(204).send("");
      if (req.method !== "POST") return res.status(405).json({ ok: false });

      const apiKey = req.get("X-API-Key") || "";
      if (!apiKey || apiKey !== INVITE_API_KEY.value()) {
        return res.status(401).json({ ok: false });
      }

      const { toEmail, orgId, inviteCode, firmName } = req.body || {};
      if (!toEmail || !orgId || !inviteCode) {
        return res.status(400).json({ ok: false });
      }

      const base = "https://stavion.cz/register.html";
      const link =
        `${base}?org=${encodeURIComponent(orgId)}` +
        `&code=${encodeURIComponent(inviteCode)}` +
        `&email=${encodeURIComponent(toEmail)}`;

      const port = Number(SMTP_PORT.value());

      const transporter = nodemailer.createTransport({
        host: SMTP_HOST.value(),
        port,
        secure: port === 465,
        auth: {
          user: SMTP_USER.value(),
          pass: SMTP_PASS.value(),
        },
      });

      await transporter.sendMail({
        from: `"STAVION" <${SMTP_USER.value()}>`,
        to: toEmail,
        subject: firmName
          ? `Pozvánka do STAVION – ${firmName}`
          : "Pozvánka do STAVION",
        html: `
          <h2>Pozvánka do STAVION</h2>
          ${firmName ? `<p>Firma: <b>${firmName}</b></p>` : ""}
          <p><a href="${link}">${link}</a></p>
        `,
      });

      return res.status(200).json({ ok: true });
    } catch (e) {
      console.error("sendInviteEmail error:", e);
      return res.status(500).json({ ok: false });
    }
  }
);

/* =========================
   CREATE CHECKOUT SESSION
========================= */

exports.createCheckoutSession = onRequest(
  {
    region: "europe-west1",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req, res) => {
    try {
      setCors(req, res);

      if (req.method === "OPTIONS") return res.status(204).send("");
      if (req.method !== "POST") return res.status(405).send("Use POST");

      const stripe = require("stripe")(STRIPE_SECRET_KEY.value());

      const {
        priceId,
        planKey,
        orgId: rawOrgId,
        companyName: rawCompanyName,
        contactName: rawContactName,
        email: rawEmail,
        registrationData,
      } = req.body || {};

      const orgId = normalizeOrgId(rawOrgId);
      const companyName = sanitizeText(rawCompanyName, 160);
      const contactName = sanitizeText(rawContactName, 160);
      const email = sanitizeEmail(rawEmail);

      if (!priceId || !orgId || !companyName || !email) {
        return res.status(400).json({
          error: "Missing priceId / orgId / companyName / email",
        });
      }

      const orgPattern = /^[a-z0-9_]{3,30}$/;
      if (!orgPattern.test(orgId)) {
        return res.status(400).json({
          error: "Invalid orgId format",
        });
      }

      const orgAvailable = await ensureOrgDoesNotExist(orgId);
      if (!orgAvailable) {
        return res.status(409).json({
          error: "Org ID already exists",
        });
      }

      const authEmailExists = await emailExistsInAuth(email);
      if (authEmailExists) {
        return res.status(409).json({
          error: "Email already exists",
        });
      }

      const finalPlanKey = planKey || inferPlanKey(priceId);
      const cleanRegistrationData = sanitizeRegistrationData(registrationData || {});

      const session = await stripe.checkout.sessions.create({
        mode: "subscription",
        payment_method_types: ["card"],
        customer_email: email,
        line_items: [
          {
            price: priceId,
            quantity: 1,
          },
        ],
        metadata: {
          orgId,
          companyName,
          contactName,
          email,
          planKey: finalPlanKey,
          priceId,
          flow: "paid_company_registration",
        },
        subscription_data: {
          trial_period_days: 30,
          metadata: {
            orgId,
            companyName,
            contactName,
            email,
            planKey: finalPlanKey,
            priceId,
            flow: "paid_company_registration",
          },
        },
        success_url:
          "https://stavion.cz/platba-uspesna.html?session_id={CHECKOUT_SESSION_ID}",
        cancel_url: "https://stavion.cz/platba-zrusena.html",
      });

      await db.collection("stripe_pending_registrations").doc(session.id).set({
        sessionId: session.id,
        orgId,
        companyName,
        contactName: contactName || null,
        email,
        planKey: finalPlanKey,
        priceId,
        flow: "paid_company_registration",
        status: "checkout_created",
        registrationData: cleanRegistrationData,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      return res.status(200).json({ url: session.url });
    } catch (err) {
      console.error("createCheckoutSession error:", err);
      return res.status(500).json({ error: err.message });
    }
  }
);

/* =========================
   GET CHECKOUT SESSION STATUS
========================= */

exports.getCheckoutSessionStatus = onRequest(
  {
    region: "europe-west1",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req, res) => {
    try {
      setCors(req, res);

      if (req.method === "OPTIONS") return res.status(204).send("");
      if (req.method !== "POST") return res.status(405).send("Use POST");

      const stripe = require("stripe")(STRIPE_SECRET_KEY.value());
      const { sessionId } = req.body || {};

      if (!sessionId) {
        return res.status(400).json({ error: "Missing sessionId" });
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["subscription"],
      });

      const paid =
        session.status === "complete" &&
        (session.payment_status === "paid" ||
          session.payment_status === "no_payment_required");

      const regSnap = await db
        .collection("stripe_pending_registrations")
        .doc(sessionId)
        .get();

      const regData = regSnap.exists ? regSnap.data() : null;

      return res.status(200).json({
        ok: true,
        paid,
        sessionId: session.id,
        email: session.customer_email || regData?.email || "",
        orgId: session.metadata?.orgId || regData?.orgId || "",
        companyName: session.metadata?.companyName || regData?.companyName || "",
        contactName: session.metadata?.contactName || regData?.contactName || "",
        priceId: session.metadata?.priceId || regData?.priceId || "",
        planKey: session.metadata?.planKey || regData?.planKey || "",
        registrationCompleted: !!regData?.registrationCompleted,
      });
    } catch (err) {
      console.error("getCheckoutSessionStatus error:", err);
      return res.status(500).json({ error: err.message });
    }
  }
);

/* =========================
   COMPLETE PAID REGISTRATION
========================= */

exports.completePaidRegistration = onRequest(
  {
    region: "europe-west1",
    secrets: [STRIPE_SECRET_KEY],
  },
  async (req, res) => {
    try {
      setCors(req, res);

      if (req.method === "OPTIONS") return res.status(204).send("");
      if (req.method !== "POST") return res.status(405).send("Use POST");

      const stripe = require("stripe")(STRIPE_SECRET_KEY.value());

      const { sessionId, password } = req.body || {};

      if (!sessionId || !password) {
        return res.status(400).json({ error: "Missing sessionId / password" });
      }

      if (String(password).length < 6) {
        return res.status(400).json({ error: "Password must have at least 6 characters" });
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId, {
        expand: ["subscription"],
      });

      const paid =
        session.status === "complete" &&
        (session.payment_status === "paid" ||
          session.payment_status === "no_payment_required");

      if (!paid) {
        return res.status(400).json({ error: "Session is not paid yet" });
      }

      const orgId = normalizeOrgId(session.metadata?.orgId);
      const companyName = sanitizeText(session.metadata?.companyName, 160);
      const contactName = sanitizeText(session.metadata?.contactName, 160);
      const email = sanitizeEmail(session.customer_email || session.metadata?.email || "");
      const priceId = session.metadata?.priceId || null;
      const planKey = session.metadata?.planKey || inferPlanKey(priceId);
      const subscriptionId =
        typeof session.subscription === "string"
          ? session.subscription
          : session.subscription?.id || null;

      if (!orgId || !companyName || !email) {
        return res.status(400).json({ error: "Missing metadata in Stripe session" });
      }

      const regRef = db.collection("stripe_pending_registrations").doc(sessionId);
      const regSnap = await regRef.get();
      const regData = regSnap.exists ? regSnap.data() : null;
      const fullData = regData?.registrationData || {};

      if (regSnap.exists && regData?.registrationCompleted) {
        return res.status(200).json({
          ok: true,
          alreadyCompleted: true,
        });
      }

      const orgRef = db.collection("orgs").doc(orgId);
      const orgSnap = await orgRef.get();
      if (orgSnap.exists) {
        return res.status(409).json({
          error: "Firma s tímto Org ID už existuje",
        });
      }

      const authExists = await emailExistsInAuth(email);
      if (authExists) {
        return res.status(409).json({
          error: "Tento e-mail už v systému existuje",
        });
      }

      const userRecord = await admin.auth().createUser({
        email,
        password,
        displayName: fullData?.owner?.name || contactName || companyName,
      });

      const uid = userRecord.uid;

      let trialEnd = null;
      let subscriptionStatus = "active";

      if (session.subscription && typeof session.subscription !== "string") {
        const sub = session.subscription;
        subscriptionStatus = sub.status || "active";
        trialEnd = unixToTimestamp(sub.trial_end || null);
      }

      await orgRef.set({
        orgId,
        companyName,
        contactName: contactName || null,
        ownerUid: uid,
        ownerEmail: email,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
        active: true,

        ico: fullData?.company?.ico || null,
        dic: fullData?.company?.dic || null,
        brandName: fullData?.company?.brandName || null,
        website: fullData?.company?.website || null,
        phone: fullData?.company?.phone || null,
        contactEmail: fullData?.company?.contactEmail || null,
        bank: fullData?.company?.bank || null,
        about: fullData?.company?.about || null,

        seat: fullData?.company?.seat || null,
        departure: fullData?.company?.departure || null,
        services: fullData?.company?.services || [],

        invite: fullData?.invite?.code
          ? { code: fullData.invite.code }
          : null,

        selectedLicensePlan: fullData?.license?.plan || null,
        billingInterval: fullData?.license?.interval || null,
        founderHalfYears: fullData?.license?.founderHalfYears || null,

        plan: planKey,
        billingActive: true,
        subscriptionStatus,
        stripeCustomerId: session.customer || null,
        stripeSubscriptionId: subscriptionId,
        stripePriceId: priceId,
        stripeCheckoutSessionId: session.id,
        paidAt: admin.firestore.FieldValue.serverTimestamp(),
        currentPeriodEnd: trialEnd,
        trialEnd: trialEnd,
        trialActive: !!trialEnd,
      });

      await db.collection("orgs").doc(orgId).collection("users").doc(uid).set({
        authUid: uid,
        role: "admin",
        active: true,
        email,
        displayName: fullData?.owner?.name || contactName || null,
        createdAt: admin.firestore.FieldValue.serverTimestamp(),
      });

      await regRef.set(
        {
          sessionId,
          orgId,
          companyName,
          contactName: contactName || null,
          email,
          planKey,
          priceId,
          stripeCustomerId: session.customer || null,
          stripeSubscriptionId: subscriptionId,
          registrationCompleted: true,
          registrationCompletedAt: admin.firestore.FieldValue.serverTimestamp(),
          registrationCompletedUid: uid,
          status: "registration_completed",
        },
        { merge: true }
      );

      return res.status(200).json({
        ok: true,
        uid,
        orgId,
      });
    } catch (err) {
      console.error("completePaidRegistration error:", err);
      return res.status(500).json({ error: err.message });
    }
  }
);

/* =========================
   STRIPE WEBHOOK
========================= */

exports.stripeWebhook = onRequest(
  {
    region: "europe-west1",
    secrets: [STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET],
  },
  async (req, res) => {
    const stripe = require("stripe")(STRIPE_SECRET_KEY.value());
    const signature = req.headers["stripe-signature"];

    let event;

    try {
      event = stripe.webhooks.constructEvent(
        req.rawBody,
        signature,
        STRIPE_WEBHOOK_SECRET.value()
      );
    } catch (err) {
      console.error("Stripe webhook signature error:", err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }

    try {
      switch (event.type) {
        case "checkout.session.completed": {
          const session = event.data.object;
          const sessionId = session.id;
          const orgId = session.metadata?.orgId || null;
          const planKey = session.metadata?.planKey || inferPlanKey(session.metadata?.priceId);
          const priceId = session.metadata?.priceId || null;
          const email = session.customer_email || session.metadata?.email || null;

          await db.collection("stripe_pending_registrations").doc(sessionId).set(
            {
              sessionId,
              orgId,
              email,
              planKey,
              priceId,
              stripeCustomerId: session.customer || null,
              stripeSubscriptionId: session.subscription || null,
              paid: true,
              status: "checkout_completed",
              paidAt: admin.firestore.FieldValue.serverTimestamp(),
            },
            { merge: true }
          );

          break;
        }

        case "invoice.paid": {
          const invoice = event.data.object;
          const subscriptionId = invoice.subscription || null;
          const orgRef = await findOrgBySubscriptionId(subscriptionId);

          if (orgRef) {
            const line = invoice.lines?.data?.[0] || null;
            const priceId = line?.price?.id || null;
            const planKey = inferPlanKey(priceId);
            const periodEndUnix = line?.period?.end || null;

            await orgRef.set(
              {
                plan: planKey,
                billingActive: true,
                subscriptionStatus: "active",
                stripePriceId: priceId,
                currentPeriodEnd: unixToTimestamp(periodEndUnix),
                trialEnd: null,
                trialActive: false,
                lastInvoiceId: invoice.id || null,
                lastPaidAt: admin.firestore.FieldValue.serverTimestamp(),
                billingUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
              },
              { merge: true }
            );
          }

          break;
        }

        case "invoice.payment_failed": {
          const invoice = event.data.object;
          const subscriptionId = invoice.subscription || null;
          const orgRef = await findOrgBySubscriptionId(subscriptionId);

          if (orgRef) {
            await orgRef.set(
              {
                billingActive: false,
                subscriptionStatus: "payment_failed",
                lastFailedInvoiceId: invoice.id || null,
                billingUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
              },
              { merge: true }
            );
          }

          break;
        }

        case "customer.subscription.deleted": {
          const subscription = event.data.object;
          const orgRef = await findOrgBySubscriptionId(subscription.id);

          if (orgRef) {
            await orgRef.set(
              {
                billingActive: false,
                subscriptionStatus: "canceled",
                canceledAt: admin.firestore.FieldValue.serverTimestamp(),
                billingUpdatedAt: admin.firestore.FieldValue.serverTimestamp(),
              },
              { merge: true }
            );
          }

          break;
        }

        default:
          console.log("Unhandled Stripe event:", event.type);
      }

      return res.status(200).json({ received: true });
    } catch (err) {
      console.error("stripeWebhook processing error:", err);
      return res.status(500).json({ error: err.message });
    }
  }
);