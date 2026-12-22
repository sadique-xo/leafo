"use server";

import { sendTeamEmail } from "@/lib/email/send-email";
import { createAdminClient } from "@/lib/supabase/admin";

export type InquiryFormState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string };

const MAX = {
  name: 200,
  company: 200,
  role: 120,
  email: 320,
  phone: 80,
  city: 200,
  projectType: 120,
  quantity: 80,
  message: 8000,
} as const;

function trimStr(value: FormDataEntryValue | null, max: number): string {
  const s = typeof value === "string" ? value.trim() : "";
  return s.length > max ? s.slice(0, max) : s;
}

function isValidEmail(s: string): boolean {
  if (s.length < 3 || s.length > MAX.email) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s);
}

export async function submitInquiryAction(
  _prev: InquiryFormState,
  formData: FormData,
): Promise<InquiryFormState> {
  const name = trimStr(formData.get("name"), MAX.name);
  const email = trimStr(formData.get("email"), MAX.email);
  const phone = trimStr(formData.get("phone"), MAX.phone);
  const message = trimStr(formData.get("message"), MAX.message);

  if (!name) {
    return { status: "error", message: "Please enter your name." };
  }
  if (!isValidEmail(email)) {
    return { status: "error", message: "Please enter a valid email address." };
  }
  if (phone.length < 5) {
    return { status: "error", message: "Please enter a phone number (with country code)." };
  }
  if (!message) {
    return { status: "error", message: "Please add a short note about what you're looking for." };
  }

  const company = trimStr(formData.get("company"), MAX.company);
  const role = trimStr(formData.get("role"), MAX.role);
  const city = trimStr(formData.get("city"), MAX.city);
  const projectType = trimStr(formData.get("projectType"), MAX.projectType);
  const quantity = trimStr(formData.get("quantity"), MAX.quantity);

  const inquiry = {
    name,
    company,
    role,
    email,
    phone,
    city,
    project_type: projectType,
    quantity,
    message,
  };

  // Either one is enough to keep the lead, so a paused database doesn't lose it.
  const [saved, emailed] = await Promise.all([saveInquiry(inquiry), emailInquiry(inquiry)]);
  if (saved || emailed) return { status: "success" };

  return {
    status: "error",
    message: "Your inquiry could not be sent. Please try again or email us directly.",
  };
}

type Inquiry = Record<
  "name" | "company" | "role" | "email" | "phone" | "city" | "project_type" | "quantity" | "message",
  string
>;

async function saveInquiry(inquiry: Inquiry): Promise<boolean> {
  try {
    const { error } = await createAdminClient()
      .from("inquiries")
      .insert(inquiry)
      .abortSignal(AbortSignal.timeout(8000));
    if (error) console.error("[saveInquiry]", error.message);
    return !error;
  } catch (e) {
    console.error("[saveInquiry]", e);
    return false;
  }
}

function emailInquiry(inquiry: Inquiry): Promise<boolean> {
  const lines = [
    ["Name", inquiry.name],
    ["Email", inquiry.email],
    ["Phone", inquiry.phone],
    ["Company", inquiry.company],
    ["Role", inquiry.role],
    ["City", inquiry.city],
    ["Project type", inquiry.project_type],
    ["Quantity", inquiry.quantity],
  ]
    .filter(([, value]) => value)
    .map(([label, value]) => `${label}: ${value}`);

  return sendTeamEmail({
    subject: `New website inquiry from ${inquiry.name}`,
    text: `${lines.join("\n")}\n\n${inquiry.message}`,
    replyTo: inquiry.email,
  });
}
