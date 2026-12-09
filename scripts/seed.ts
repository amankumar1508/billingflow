import mongoose from "mongoose";
import {
  ActivityLogModel,
  CounterModel,
  CustomerModel,
  InvoiceModel,
  PaymentModel,
  PricingPlanModel,
  ProductModel,
  SubscriptionModel,
} from "../models";
import { calculateNextBillingDate } from "../lib/domain/billing-dates";
import { computeTotals } from "../lib/domain/money";

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("MONGODB_URI is not set. Add it to .env.local or pass it in the environment.");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("Connected to MongoDB for seeding...");

  await Promise.all([
    CustomerModel.deleteMany({}),
    ProductModel.deleteMany({}),
    PricingPlanModel.deleteMany({}),
    SubscriptionModel.deleteMany({}),
    InvoiceModel.deleteMany({}),
    PaymentModel.deleteMany({}),
    ActivityLogModel.deleteMany({}),
    CounterModel.deleteMany({}),
  ]);

  const customers = await CustomerModel.insertMany([
    {
      name: "Aarav Sharma",
      email: "aarav@novatech.in",
      phone: "+91 98201 44510",
      companyName: "NovaTech Labs",
      billingAddress: "402 Indiranagar, Bengaluru 560038",
      notes: "Enterprise SaaS client",
    },
    {
      name: "Priya Nair",
      email: "priya@craftstudio.io",
      phone: "+91 98450 21890",
      companyName: "CraftStudio Design",
      billingAddress: "14 Bandra West, Mumbai 400050",
      notes: "Annual billing preferred",
    },
    {
      name: "Rohan Mehta",
      email: "rohan@pulsehealth.co",
      phone: "+91 97112 33409",
      companyName: "PulseHealth Care",
      billingAddress: "88 Cyber Hub, Gurugram 122002",
      notes: "UPI & NEFT payments",
    },
    {
      name: "Ananya Iyer",
      email: "ananya@finbridge.in",
      phone: "+91 99001 77654",
      companyName: "FinBridge Advisory",
      billingAddress: "21 Anna Nagar, Chennai 600040",
    },
    {
      name: "Vikram Patel",
      email: "vikram@orbitcloud.dev",
      phone: "+91 98980 55123",
      companyName: "OrbitCloud Systems",
      billingAddress: "19 SG Highway, Ahmedabad 380054",
    },
  ]);

  const products = await ProductModel.insertMany([
    {
      name: "BillingFlow Core",
      description: "Automated invoicing, customer ledger, and revenue analytics.",
      category: "SaaS Platform",
      status: "active",
    },
    {
      name: "Analytics Add-On",
      description: "Cohort retention, MRR forecasting, and custom exports.",
      category: "Add-On",
      status: "active",
    },
    {
      name: "Onboarding Concierge",
      description: "One-time white-glove data migration and team training.",
      category: "Professional Services",
      status: "active",
    },
  ]);

  const plans = await PricingPlanModel.insertMany([
    {
      productId: products[0]._id,
      name: "Starter Monthly",
      pricePaise: 199900,
      billingInterval: "monthly",
      currency: "INR",
      status: "active",
    },
    {
      productId: products[0]._id,
      name: "Growth Monthly",
      pricePaise: 499900,
      billingInterval: "monthly",
      currency: "INR",
      status: "active",
    },
    {
      productId: products[0]._id,
      name: "Growth Yearly",
      pricePaise: 4999000,
      billingInterval: "yearly",
      currency: "INR",
      status: "active",
    },
    {
      productId: products[1]._id,
      name: "Pro Insights Monthly",
      pricePaise: 149900,
      billingInterval: "monthly",
      currency: "INR",
      status: "active",
    },
    {
      productId: products[2]._id,
      name: "Migration Package",
      pricePaise: 1500000,
      billingInterval: "one_time",
      currency: "INR",
      status: "active",
    },
  ]);

  await SubscriptionModel.insertMany([
    {
      customerId: customers[0]._id,
      productId: products[0]._id,
      pricingPlanId: plans[1]._id,
      status: "active",
      startDate: "2026-09-15",
      currentPeriodStart: "2026-11-15",
      nextBillingDate: calculateNextBillingDate("2026-11-15", "monthly", 15),
      anchorDay: 15,
      history: [{ action: "created", toPlanId: plans[1]._id, toStatus: "active", note: "Initial Growth plan" }],
    },
    {
      customerId: customers[1]._id,
      productId: products[0]._id,
      pricingPlanId: plans[2]._id,
      status: "active",
      startDate: "2026-01-10",
      currentPeriodStart: "2026-01-10",
      nextBillingDate: calculateNextBillingDate("2026-01-10", "yearly", 10),
      anchorDay: 10,
      history: [{ action: "created", toPlanId: plans[2]._id, toStatus: "active", note: "Annual contract" }],
    },
    {
      customerId: customers[2]._id,
      productId: products[1]._id,
      pricingPlanId: plans[3]._id,
      status: "active",
      startDate: "2026-10-20",
      currentPeriodStart: "2026-11-20",
      nextBillingDate: calculateNextBillingDate("2026-11-20", "monthly", 20),
      anchorDay: 20,
      history: [{ action: "created", toPlanId: plans[3]._id, toStatus: "active" }],
    },
    {
      customerId: customers[3]._id,
      productId: products[0]._id,
      pricingPlanId: plans[0]._id,
      status: "paused",
      startDate: "2026-08-05",
      currentPeriodStart: "2026-10-05",
      nextBillingDate: calculateNextBillingDate("2026-10-05", "monthly", 5),
      anchorDay: 5,
      pausedAt: new Date(),
      history: [
        { action: "created", toPlanId: plans[0]._id, toStatus: "active" },
        { action: "paused", fromStatus: "active", toStatus: "paused", note: "Seasonal pause" },
      ],
    },
    {
      customerId: customers[4]._id,
      productId: products[0]._id,
      pricingPlanId: plans[0]._id,
      status: "cancelled",
      startDate: "2026-06-01",
      currentPeriodStart: "2026-09-01",
      nextBillingDate: null,
      anchorDay: 1,
      cancelledAt: new Date(),
      history: [
        { action: "created", toPlanId: plans[0]._id, toStatus: "active" },
        { action: "cancelled", fromStatus: "active", toStatus: "cancelled", note: "Switched tier" },
      ],
    },
  ]);

  const inv1Items = [{ description: "BillingFlow Growth Monthly", quantity: 1, unitPricePaise: 499900, totalPaise: 499900 }];
  const inv1Totals = computeTotals(inv1Items.map((i) => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPricePaise })), 0, 1800);

  const inv2Items = [{ description: "BillingFlow Growth Yearly", quantity: 1, unitPricePaise: 4999000, totalPaise: 4999000 }];
  const inv2Totals = computeTotals(inv2Items.map((i) => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPricePaise })), 250000, 1800);

  const inv3Items = [
    { description: "Pro Insights Monthly", quantity: 2, unitPricePaise: 149900, totalPaise: 299800 },
    { description: "Migration Package", quantity: 1, unitPricePaise: 1500000, totalPaise: 1500000 },
  ];
  const inv3Totals = computeTotals(inv3Items.map((i) => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPricePaise })), 0, 1800);

  const inv4Items = [{ description: "Starter Monthly", quantity: 1, unitPricePaise: 199900, totalPaise: 199900 }];
  const inv4Totals = computeTotals(inv4Items.map((i) => ({ description: i.description, quantity: i.quantity, unitPrice: i.unitPricePaise })), 0, 1800);

  const invoices = await InvoiceModel.insertMany([
    {
      invoiceNumber: "INV-00001",
      customerId: customers[0]._id,
      customerSnapshot: { name: customers[0].name, email: customers[0].email, companyName: customers[0].companyName, billingAddress: customers[0].billingAddress },
      lineItems: inv1Items,
      subtotalPaise: inv1Totals.subtotal,
      discountPaise: inv1Totals.discount,
      taxBps: 1800,
      taxPaise: inv1Totals.tax,
      totalPaise: inv1Totals.total,
      paidPaise: inv1Totals.total,
      balanceDuePaise: 0,
      issueDate: "2026-10-15",
      dueDate: "2026-10-30",
      status: "paid",
    },
    {
      invoiceNumber: "INV-00002",
      customerId: customers[1]._id,
      customerSnapshot: { name: customers[1].name, email: customers[1].email, companyName: customers[1].companyName, billingAddress: customers[1].billingAddress },
      lineItems: inv2Items,
      subtotalPaise: inv2Totals.subtotal,
      discountPaise: inv2Totals.discount,
      taxBps: 1800,
      taxPaise: inv2Totals.tax,
      totalPaise: inv2Totals.total,
      paidPaise: inv2Totals.total,
      balanceDuePaise: 0,
      issueDate: "2026-11-10",
      dueDate: "2026-11-25",
      status: "paid",
    },
    {
      invoiceNumber: "INV-00003",
      customerId: customers[2]._id,
      customerSnapshot: { name: customers[2].name, email: customers[2].email, companyName: customers[2].companyName, billingAddress: customers[2].billingAddress },
      lineItems: inv3Items,
      subtotalPaise: inv3Totals.subtotal,
      discountPaise: inv3Totals.discount,
      taxBps: 1800,
      taxPaise: inv3Totals.tax,
      totalPaise: inv3Totals.total,
      paidPaise: 1000000,
      balanceDuePaise: inv3Totals.total - 1000000,
      issueDate: "2026-12-01",
      dueDate: "2026-12-20",
      status: "pending",
    },
    {
      invoiceNumber: "INV-00004",
      customerId: customers[3]._id,
      customerSnapshot: { name: customers[3].name, email: customers[3].email, companyName: customers[3].companyName, billingAddress: customers[3].billingAddress },
      lineItems: inv4Items,
      subtotalPaise: inv4Totals.subtotal,
      discountPaise: inv4Totals.discount,
      taxBps: 1800,
      taxPaise: inv4Totals.tax,
      totalPaise: inv4Totals.total,
      paidPaise: 0,
      balanceDuePaise: inv4Totals.total,
      issueDate: "2026-11-01",
      dueDate: "2026-11-15",
      status: "overdue",
    },
  ]);

  await PaymentModel.insertMany([
    {
      paymentReference: "PAY-00001",
      idempotencyKey: "seed-pay-001",
      invoiceId: invoices[0]._id,
      customerId: customers[0]._id,
      amountPaise: inv1Totals.total,
      paymentMethod: "upi",
      paymentDate: "2026-10-18",
      status: "succeeded",
    },
    {
      paymentReference: "PAY-00002",
      idempotencyKey: "seed-pay-002",
      invoiceId: invoices[1]._id,
      customerId: customers[1]._id,
      amountPaise: inv2Totals.total,
      paymentMethod: "bank_transfer",
      paymentDate: "2026-11-14",
      status: "succeeded",
    },
    {
      paymentReference: "PAY-00003",
      idempotencyKey: "seed-pay-003",
      invoiceId: invoices[2]._id,
      customerId: customers[2]._id,
      amountPaise: 1000000,
      paymentMethod: "card_simulated",
      paymentDate: "2026-12-03",
      status: "succeeded",
      notes: "Partial advance payment",
    },
    {
      paymentReference: "PAY-00004",
      idempotencyKey: "seed-pay-004",
      invoiceId: invoices[3]._id,
      customerId: customers[3]._id,
      amountPaise: inv4Totals.total,
      paymentMethod: "upi",
      paymentDate: "2026-11-16",
      status: "failed",
      failureReason: "Simulated bank timeout",
    },
  ]);

  await CounterModel.insertMany([
    { _id: "invoice", seq: 4 },
    { _id: "payment", seq: 4 },
  ]);

  await ActivityLogModel.insertMany([
    { entityType: "customer", entityId: String(customers[0]._id), action: "created", summary: "Seeded demo customers and products" },
    { entityType: "invoice", entityId: String(invoices[2]._id), action: "created", summary: "Invoice INV-00003 issued to PulseHealth Care" },
    { entityType: "payment", entityId: String(invoices[2]._id), action: "succeeded", summary: "Partial payment PAY-00003 recorded for INV-00003" },
  ]);

  console.log("Seeded BillingFlow demo data successfully.");
  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
