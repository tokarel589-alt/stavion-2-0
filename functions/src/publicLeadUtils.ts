export const parseAllowedOrigins = (raw: string) =>
  raw
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

export const parsePublicLeadBlocklist = (raw: string) =>
  raw
    .split(",")
    .map((v) => v.trim().toLowerCase())
    .filter(Boolean);

export const isAllowedPublicLeadStatusTransition = (from: string, to: string) => {
  if (from === to) return true;
  const transitions: Record<string, string[]> = {
    new: ["contacted", "qualified", "lost"],
    contacted: ["qualified", "lost"],
    qualified: ["won", "lost", "contacted"],
    won: [],
    lost: []
  };
  return transitions[from]?.includes(to) ?? false;
};

export const assessPublicLeadRisk = (payload: { email: string; phone?: string; message: string }, ip: string) => {
  const flags: string[] = [];
  const lowerEmail = payload.email.toLowerCase();
  const lowerMessage = payload.message.toLowerCase();

  if (/(mailinator|tempmail|10minutemail|guerrillamail)/.test(lowerEmail)) {
    flags.push("disposable_email");
  }
  if (/(https?:\/\/|www\.)/.test(lowerMessage)) {
    flags.push("message_contains_url");
  }
  if (/(.)\1{7,}/.test(lowerMessage.replace(/\s+/g, ""))) {
    flags.push("repetitive_text_pattern");
  }
  if ((!payload.phone || payload.phone.trim().length < 7) && payload.message.trim().length < 25) {
    flags.push("low_signal_contact");
  }
  if (ip === "unknown") {
    flags.push("unknown_ip");
  }

  const riskLevel = flags.some((f) => f === "disposable_email" || f === "message_contains_url") ? "high" : flags.length >= 2 ? "medium" : "low";
  return { riskLevel, flags };
};
