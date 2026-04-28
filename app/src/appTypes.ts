import type { User } from "firebase/auth";

export type OrgContext = {
  orgId: string;
  setOrgId: (next: string) => void;
  user: User;
};
