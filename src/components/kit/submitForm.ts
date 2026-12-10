import { createElement, useEffect, useRef, useState, type FormEvent } from "react";

export type FormStatus = "idle" | "sending" | "sent" | "error";
export type SubmitResult = { ok: true } | { ok: false; error: string };

const API_URL = String(import.meta.env.VITE_API_URL ?? "").trim().replace(/\/+$/, "");
const PROJECT_ID = String(import.meta.env.VITE_PROJECT_ID ?? "").trim();
const LOADED_AT = Date.now();

export const formEndpoint = () => (API_URL && PROJECT_ID ? `${API_URL}/forms/${PROJECT_ID}` : "");

export const okOrThrow = (res: Response) => {
  if (!res.ok) throw new Error(`Form not sent (${res.status})`);
  return res;
};

const formOf =(target: Element | null) => (target instanceof HTMLFormElement ? target : (target?.closest("form") ?? null));

const fieldsOf = (form: HTMLFormElement) => {
  const fields: Record<string, string> = {};
  new FormData(form).forEach((value, key) => {
    if (typeof value !== "string") return;
    fields[key] = key in fields ? `${fields[key]}, ${value}` : value;
  });
  return fields;
};

export async function submitForm(source: Element | Record<string, string>, startedAt = LOADED_AT): Promise<SubmitResult> {
  const endpoint = formEndpoint();
  const form = source instanceof Element ? formOf(source) : null;
  const fields = source instanceof Element ? (form ? fieldsOf(form) : null) : source;
  if (!fields) return { ok: false, error: "This form could not be read." };
  if (!endpoint) return { ok: true };
  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fields, _t: Date.now() - startedAt, page: window.location.pathname }),
    });
    if (res.ok) return { ok: true };
    const body = (await res.json().catch(() => null)) as { message?: unknown } | null;
    return { ok: false, error: typeof body?.message === "string" ? body.message : "Your message could not be sent. Please try again." };
  } catch {
    return { ok: false, error: "Your message could not be sent. Check your connection and try again." };
  }
}

export async function sendForm(target: EventTarget | null): Promise<boolean> {
  const form = formOf(target instanceof Element ? target : null);
  if (!form) return false;
  const buttons = [...form.querySelectorAll<HTMLButtonElement | HTMLInputElement>("button[type=submit], button:not([type]), input[type=submit]")];
  buttons.forEach((b) => (b.disabled = true));
  form.setAttribute("aria-busy", "true");
  const result = await submitForm(form);
  form.removeAttribute("aria-busy");
  buttons.forEach((b) => (b.disabled = false));
  if (result.ok) return true;
  const field = form.querySelector<HTMLInputElement | HTMLTextAreaElement>("input:not([type=hidden]):not([name=_hp]), textarea");
  if (field) {
    field.setCustomValidity(result.error);
    field.reportValidity();
    field.addEventListener("input", () => field.setCustomValidity(""), { once: true });
  }
  return false;
}

export function useSiteForm<T = Record<string, string>>(onSent?: (fields: T) => void) {
  const [status, setStatus] = useState<FormStatus>("idle");
  const [error, setError] = useState("");
  const startedAt = useRef(LOADED_AT);

  useEffect(() => {
    startedAt.current = Date.now();
  }, []);

  const reset = () => {
    setStatus("idle");
    setError("");
  };

  const submitFields = (customFields: Record<string, string>) => {
    if (status === "sending") return;
    setStatus("sending");
    setError("");
    void submitForm(customFields, startedAt.current).then((result) => {
      if (result.ok) {
        setStatus("sent");
        onSent?.(customFields as unknown as T);
        return;
      }
      setStatus("error");
      setError(result.error);
    });
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (status === "sending") return;
    const form = event.currentTarget;
    const fields = fieldsOf(form);
    setStatus("sending");
    setError("");
    void submitForm(fields, startedAt.current).then((result) => {
      if (result.ok) {
        setStatus("sent");
        onSent?.(fields as T);
        return;
      }
      setStatus("error");
      setError(result.error);
    });
  };

  const honeypot = createElement("input", {
    type: "text",
    name: "_hp",
    tabIndex: -1,
    autoComplete: "off",
    "aria-hidden": true,
    defaultValue: "",
    style: { position: "absolute", left: "-9999px", width: 1, height: 1, opacity: 0, pointerEvents: "none" },
  });

  return { status, error, onSubmit, submitFields, reset, honeypot, sending: status === "sending", sent: status === "sent", failed: status === "error" };
}
