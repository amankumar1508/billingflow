import mongoose from "mongoose";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  createCustomer,
  deleteCustomerSafely,
} from "@/services/customer.service";
import { createPricingPlan, createProduct } from "@/services/product.service";
import {
  changeSubscriptionPlan,
  createSubscription,
  renewSubscription,
  transitionSubscription,
} from "@/services/subscription.service";
import { createInvoice } from "@/services/invoice.service";
import { recordPayment } from "@/services/payment.service";
import {
  getAnalyticsOverview,
  getRevenueTrends,
  getSubscriptionAnalytics,
} from "@/services/analytics.service";

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo.stop();
});

beforeEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key of Object.keys(collections)) {
    await collections[key].deleteMany({});
  }
});

describe("BillingFlow end-to-end service integration", () => {
  it("handles customer, product, subscription lifecycle, invoicing, partial payments, and analytics", async () => {
    // 1. Customer creation & duplicate rejection
    const customer = await createCustomer({
      name: "Aarav Sharma",
      email: "aarav@novatech.in",
      phone: "+91 9820144510",
      companyName: "NovaTech",
      billingAddress: "Bengaluru",
      notes: "",
    });
    await expect(
      createCustomer({
        name: "Duplicate",
        email: "aarav@novatech.in",
        phone: "",
        companyName: "",
        billingAddress: "",
        notes: "",
      }),
    ).rejects.toThrow(/already exists/i);

    // 2. Product & Pricing Plans
    const product = await createProduct({
      name: "BillingFlow Core",
      description: "Core SaaS",
      category: "SaaS",
      status: "active",
    });
    const starterPlan = await createPricingPlan({
      productId: String(product._id),
      name: "Starter Monthly",
      pricePaise: 100000,
      billingInterval: "monthly",
      currency: "INR",
      status: "active",
    });
    const proPlan = await createPricingPlan({
      productId: String(product._id),
      name: "Pro Yearly",
      pricePaise: 2400000,
      billingInterval: "yearly",
      currency: "INR",
      status: "active",
    });

    // 3. Subscription lifecycle
    const sub = await createSubscription({
      customerId: String(customer._id),
      pricingPlanId: String(starterPlan._id),
      startDate: "2026-01-31",
    });
    expect(sub.nextBillingDate).toBe("2026-02-28");

    const upgraded = await changeSubscriptionPlan(String(sub._id), {
      pricingPlanId: String(proPlan._id),
    });
    expect(upgraded.nextBillingDate).toBe("2027-01-31");

    const paused = await transitionSubscription(String(sub._id), "paused");
    expect(paused.status).toBe("paused");
    await expect(renewSubscription(String(sub._id))).rejects.toThrow(/Resume/i);

    const resumed = await transitionSubscription(String(sub._id), "active");
    expect(resumed.status).toBe("active");

    const renewed = await renewSubscription(String(sub._id));
    expect(renewed.currentPeriodStart).toBe("2027-01-31");
    expect(renewed.nextBillingDate).toBe("2028-01-31");

    // 4. Invoice creation & server-side totals
    const invoice = await createInvoice({
      customerId: String(customer._id),
      dueDate: "2099-12-31",
      issueDate: "2026-12-01",
      lineItems: [{ description: "Pro Plan", quantity: 1, unitPricePaise: 100000 }],
      discountPaise: 10000,
      taxBps: 1800,
      status: "pending",
      notes: "",
    });
    // (100000 - 10000) * 1.18 = 106200
    expect(invoice.invoiceNumber).toBe("INV-00001");
    expect(invoice.totalPaise).toBe(106200);
    expect(invoice.balanceDuePaise).toBe(106200);

    // 5. Payments: failed, partial, overpayment rejection, idempotency, full settlement
    await recordPayment({
      invoiceId: String(invoice._id),
      amountPaise: 50000,
      paymentMethod: "upi",
      status: "failed",
      idempotencyKey: "key-fail-1",
      failureReason: "Timeout",
      notes: "",
    });
    const partial = await recordPayment({
      invoiceId: String(invoice._id),
      amountPaise: 50000,
      paymentMethod: "upi",
      status: "succeeded",
      idempotencyKey: "key-ok-1",
      failureReason: "",
      notes: "",
    });
    expect(partial.invoice.balanceDuePaise).toBe(56200);
    expect(partial.invoice.status).toBe("pending");

    await expect(
      recordPayment({
        invoiceId: String(invoice._id),
        amountPaise: 50000,
        paymentMethod: "upi",
        status: "succeeded",
        idempotencyKey: "key-ok-1",
        failureReason: "",
        notes: "",
      }),
    ).rejects.toThrow(/Duplicate payment/i);

    await expect(
      recordPayment({
        invoiceId: String(invoice._id),
        amountPaise: 60000,
        paymentMethod: "cash",
        status: "succeeded",
        idempotencyKey: "key-over-1",
        failureReason: "",
        notes: "",
      }),
    ).rejects.toThrow(/exceeds/i);

    const finalPay = await recordPayment({
      invoiceId: String(invoice._id),
      amountPaise: 56200,
      paymentMethod: "bank_transfer",
      status: "succeeded",
      idempotencyKey: "key-ok-2",
      failureReason: "",
      notes: "",
    });
    expect(finalPay.invoice.balanceDuePaise).toBe(0);
    expect(finalPay.invoice.status).toBe("paid");

    // 6. Analytics verification
    const overview = await getAnalyticsOverview();
    expect(overview.invoicedRevenuePaise).toBe(106200);
    expect(overview.collectedCashPaise).toBe(106200);
    expect(overview.outstandingBalancePaise).toBe(0);
    expect(overview.mrrPaise).toBe(200000); // 2400000 / 12

    const trends = await getRevenueTrends();
    expect(trends.monthlySeries.length).toBeGreaterThan(0);

    const subStats = await getSubscriptionAnalytics();
    expect(subStats.statusDistribution.find((s) => s.key === "active")?.count).toBe(1);

    // 7. Safe customer deletion -> archives instead of deleting
    const delResult = await deleteCustomerSafely(String(customer._id));
    expect(delResult.archived).toBe(true);

    // 8. Cancelled subscription cannot be renewed
    await transitionSubscription(String(sub._id), "cancelled");
    await expect(renewSubscription(String(sub._id))).rejects.toThrow(/cannot be renewed/i);
  });
});

