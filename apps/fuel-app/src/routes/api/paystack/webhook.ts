import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/api/paystack/webhook")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const raw = await request.text();
        const signature = request.headers.get("x-paystack-signature") ?? "";
        const { paystackSignatureOk } = await import("@/lib/topasu/paystack.server");
        if (!paystackSignatureOk(raw, signature)) {
          return new Response("invalid signature", { status: 401 });
        }
        const body = JSON.parse(raw) as { event?: string; data?: { reference?: string } };
        if (body.event === "charge.success" && body.data?.reference) {
          const { settlePaystackReference } = await import("@/lib/topasu/api");
          try {
            await settlePaystackReference(body.data.reference);
          } catch {
            /* Paystack retries. settle is idempotent once paid. */
          }
        }
        return new Response("ok");
      },
    },
  },
});
