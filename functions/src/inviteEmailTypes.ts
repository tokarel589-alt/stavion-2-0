import type { Firestore } from "firebase-admin/firestore";
import { defineSecret, defineString } from "firebase-functions/params";

export type SecretParamRef = ReturnType<typeof defineSecret>;
export type StringParamRef = ReturnType<typeof defineString>;

/** Závislosti pro odeslání pozvánky e-mailem (SMTP + base URL aplikace). */
export type SendInviteEmailDeps = {
  db: Firestore;
  stavionAppBase: StringParamRef;
  smtpHost: SecretParamRef;
  smtpPort: SecretParamRef;
  smtpUser: SecretParamRef;
  smtpPass: SecretParamRef;
};
