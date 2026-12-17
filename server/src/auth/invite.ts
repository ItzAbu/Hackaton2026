import crypto from "node:crypto";
import { config } from "../config.js";

// 24 byte -> 32 caratteri base64url
export const newInviteToken = () => crypto.randomBytes(24).toString("base64url");

export function inviteExpiry(from = new Date()): Date {
  return new Date(from.getTime() + config.inviteTtlDays * 24 * 60 * 60 * 1000);
}
