const { env, load, save, hmac, safeEqualHex } = require("./_lib");

async function rawBody(req) {
  const chunks = [];
  for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  return Buffer.concat(chunks);
}
const handler = async (req, res) => {
  if (req.method !== "POST") return res.status(405).send("Method not allowed");
  try {
    const raw = await rawBody(req);
    const signature = req.headers["x-razorpay-signature"];
    const expected = hmac(raw, env("RAZORPAY_WEBHOOK_SECRET"));
    if (!safeEqualHex(signature, expected)) return res.status(400).send("Invalid signature");
    const event = JSON.parse(raw.toString("utf8"));
    if (event.event === "payment_link.paid") {
      const link = event.payload?.payment_link?.entity;
      if (link?.id && link.status === "paid" && link.amount === 9900 && link.amount_paid >= 9900) {
        const key = "mankekhat:plink:" + link.id;
        const order = await load(key);
        if (order && order.referenceId === link.reference_id && order.amount === 9900) {
          await save(key, { ...order, status: "paid", paymentId: link.payments?.[0]?.payment_id || order.paymentId || null, paidAt: new Date().toISOString() });
        }
      }
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error("Webhook error:", error.message);
    return res.status(500).send("Webhook processing failed");
  }
};
module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
