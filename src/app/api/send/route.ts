import { EmailTemplate } from "@/components/email-template";
import { config } from "@/data/config";
import { Resend } from "resend";
import { z } from "zod";

// Without RESEND_API_KEY the route answers 503 and the form falls back to a
// pre-filled mailto: link, so the site needs no paid or signed-up service.
const resend = process.env.RESEND_API_KEY
  ? new Resend(process.env.RESEND_API_KEY)
  : null;

const rateLimit = new Map<string, { count: number; resetAt: number }>();
const RATE_LIMIT_MAX = 3;
const RATE_LIMIT_WINDOW_MS = 60 * 1000;

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const entry = rateLimit.get(ip);
  if (!entry || now > entry.resetAt) {
    rateLimit.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }
  entry.count++;
  return entry.count > RATE_LIMIT_MAX;
}

const Email = z.object({
  fullName: z.string().min(2, "Full name is invalid!"),
  email: z.string().email({ message: "Email is invalid!" }),
  message: z.string().min(10, "Message is too short!"),
});
export async function POST(req: Request) {
  try {
    const ip = req.headers.get("x-forwarded-for") ?? "unknown";
    if (isRateLimited(ip)) {
      return Response.json({ error: "Too many requests. Please try again later." }, { status: 429 });
    }

    const body = await req.json();
    const {
      success: zodSuccess,
      data: zodData,
      error: zodError,
    } = Email.safeParse(body);
    if (!zodSuccess)
      return Response.json({ error: zodError?.message }, { status: 400 });

    if (!resend)
      return Response.json(
        { error: "Email sending is not configured", fallback: "mailto" },
        { status: 503 }
      );

    const { data: resendData, error: resendError } = await resend.emails.send({
      // Without a verified domain, Resend only sends from its onboarding address,
      // and only to the account owner's own email (config.email).
      from: "Portfolio <onboarding@resend.dev>",
      to: [config.email],
      // Replying in the inbox goes straight to the visitor.
      replyTo: zodData.email,
      subject: `Portfolio message from ${zodData.fullName.slice(0, 80)}`,
      react: EmailTemplate({
        fullName: zodData.fullName,
        email: zodData.email,
        message: zodData.message,
      }) as React.ReactElement,
    });

    if (resendError) {
      console.error("Resend rejected the contact email:", resendError.message);
      return Response.json({ error: "Failed to send email" }, { status: 500 });
    }

    return Response.json(resendData);
  } catch (error) {
    console.error("Contact form failed:", error);
    return Response.json({ error: "Failed to send email" }, { status: 500 });
  }
}
