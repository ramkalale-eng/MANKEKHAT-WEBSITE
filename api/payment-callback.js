const { env, basicAuth, load, save, hmac, safeEqualHex } = require("./_lib");

const GOOGLE_FORM_URL = "https://docs.google.com/forms/d/e/1FAIpQLSfdmuSmTNKRklhlvyy0xlFnM27h5ZC3c5cqfeqBPwPOMxKVDw/viewform?usp=header";
module.exports = async (req, res) => {
  if (req.method !== "GET") return res.status(405).send("Method not allowed");
  try {
    const q = req.query || {};
    const linkId = q.razorpay_payment_link_id;
    const referenceId = q.razorpay_payment_link_reference_id;
    const paymentId = q.razorpay_payment_id;
    const status = q.razorpay_payment_link_status;
    const signature = q.razorpay_signature;
    if (!linkId || !referenceId || !paymentId || status !== "paid" || !signature) {
      return res.status(400).send("Payment is not confirmed. If money was deducted, contact ManKeKhat with your payment ID.");
    }
    const order = await load("mankekhat:plink:" + linkId);
    if (!order || order.referenceId !== referenceId || order.amount !== 9900) {
      return res.status(400).send("Payment reference could not be verified. Please contact ManKeKhat.");
    }
    const expected = hmac([linkId, referenceId, status, paymentId].join("|"), env("RAZORPAY_KEY_SECRET"));
    if (!safeEqualHex(signature, expected)) return res.status(400).send("Payment signature verification failed.");
    const apiResponse = await fetch("https://api.razorpay.com/v1/payment_links/" + encodeURIComponent(linkId), {
      headers: { Authorization: basicAuth() }
    });
    const link = await apiResponse.json();
    if (!apiResponse.ok || link.status !== "paid" || link.amount !== 9900 || link.amount_paid < 9900 || link.reference_id !== referenceId) {
      return res.status(400).send("Payment is not marked paid by Razorpay. Please refresh later or contact ManKeKhat.");
    }
    await save("mankekhat:plink:" + linkId, { ...order, status: "paid", paymentId, paidAt: new Date().toISOString() });
    return res.redirect(303, GOOGLE_FORM_URL);
  } catch (error) {
    console.error("Payment callback error:", error.message);
    return res.status(500).send("We could not verify your payment right now. Please contact ManKeKhat before paying again.");
  }
};
