export type ToastDetail = {
  message: string;
  /** "card" shows the referee's yellow card beside the message. */
  tone?: "plain" | "card";
};

/** Fire-and-forget toasts: any component can call this; <Delights> renders them. */
export function toast(message: string, tone: ToastDetail["tone"] = "plain") {
  window.dispatchEvent(new CustomEvent<ToastDetail>("site:toast", { detail: { message, tone } }));
}

export async function copyEmail(email: string) {
  try {
    await navigator.clipboard.writeText(email);
    toast(`Copied ${email}`);
  } catch {
    window.location.href = `mailto:${email}`;
  }
}
