const { env, basicAuth, save } = require("./_lib");

module.exports = async (req, res) => {
  if (req.method !== "POST") return res.status(405).json({ error: "Method not allowed" });
  try {
    const referenceId = require("crypto").randomBytes(16).toString("hex");
    const payload = {
      amount: 9900,
      currency: "INR",
      accept_partial: false,
      description: "ManKeKhat - Akhil Bharatiya Ghazal Mahotsav Entry Fee",
      reference_id: referenceId,
      callback_url: "https://mankekhat.com/api/payment-callback",
      callback_method: "get",
      reminder_enable: false
    };
    const response = await fetch("https://api.razorpay.com/v1/payment_links", {
      method: "POST",
      headers: { Authorization: basicAuth(), "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const link = await response.json();
    if (!response.ok || !link.id || !link.short_url) {
      const details = link.error || {};
      console.error("Razorpay create payment link failed", {
        httpStatus: response.status,
        code: details.code || null,
        description: details.description || null,
        field: details.field || null,
        source: details.source || null,
        step: details.step || null,
        reason: details.reason || null
      });
      return res.status(502).json({ error: "Unable to create payment link. Please try again." });
    }
    await save("mankekhat:plink:" + link.id, {
      referenceId,
      paymentLinkId: link.id,
      amount: 9900,
      status: "created",
      createdAt: new Date().toISOString()
    });
    return res.status(200).json({ paymentUrl: link.short_url });
  } catch (error) {
    console.error("Create link error:", error.message);
    return res.status(500).json({ error: "Payment service is temporarily unavailable." });
  }
};
