export const canMutateForBillingState = (billingState: unknown) => {
  if (billingState == null || billingState === "") return true;
  return billingState !== "suspended" && billingState !== "cancelled";
};
