import type { Firestore } from "firebase-admin/firestore";
import { defineSecret, defineString } from "firebase-functions/params";

type SecretRef = ReturnType<typeof defineSecret>;
type StringParamRef = ReturnType<typeof defineString>;

export type SubmitPublicLeadDeps = {
  db: Firestore;
  getAllowedOrigins: () => string[];
  getPublicLeadBlocklist: () => string[];
  publicLeadNotifyTo: StringParamRef;
  smtpHost: SecretRef;
  smtpPort: SecretRef;
  smtpUser: SecretRef;
  smtpPass: SecretRef;
};
