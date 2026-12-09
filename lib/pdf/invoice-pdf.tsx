import React from "react";
import { Document, Page, StyleSheet, Text, View, renderToBuffer } from "@react-pdf/renderer";
import { formatPaise } from "@/lib/formatters/money";
import type { IInvoice } from "@/models";

const styles = StyleSheet.create({
  page: { padding: 40, fontSize: 10, fontFamily: "Helvetica", color: "#0f172a" },
  header: { flexDirection: "row", justifyContent: "space-between", marginBottom: 24, borderBottomWidth: 1, borderBottomColor: "#e2e8f0", paddingBottom: 16 },
  brand: { fontSize: 20, fontWeight: "bold", color: "#4f46e5" },
  title: { fontSize: 16, fontWeight: "bold", textAlign: "right" },
  muted: { color: "#64748b", marginTop: 2 },
  section: { marginBottom: 18 },
  row: { flexDirection: "row", justifyContent: "space-between" },
  tableHeader: { flexDirection: "row", backgroundColor: "#f8fafc", borderBottomWidth: 1, borderBottomColor: "#cbd5e1", paddingVertical: 6, paddingHorizontal: 8, fontWeight: "bold" },
  tableRow: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: "#e2e8f0", paddingVertical: 8, paddingHorizontal: 8 },
  colDesc: { flex: 4 },
  colQty: { flex: 1, textAlign: "right" },
  colPrice: { flex: 2, textAlign: "right" },
  colTotal: { flex: 2, textAlign: "right" },
  totalsBox: { marginTop: 16, alignSelf: "flex-end", width: 220 },
  totalRow: { flexDirection: "row", justifyContent: "space-between", paddingVertical: 4 },
  grandTotal: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8, marginTop: 4, borderTopWidth: 1, borderTopColor: "#0f172a", fontWeight: "bold", fontSize: 12 },
  footer: { marginTop: 32, paddingTop: 12, borderTopWidth: 1, borderTopColor: "#e2e8f0", color: "#64748b", fontSize: 9 },
});

export async function generateInvoicePdfBuffer(invoice: IInvoice): Promise<Buffer> {
  const doc = (
    <Document>
      <Page size="A4" style={styles.page}>
        <View style={styles.header}>
          <View>
            <Text style={styles.brand}>BillingFlow</Text>
            <Text style={styles.muted}>Billing & Subscription Management</Text>
          </View>
          <View>
            <Text style={styles.title}>INVOICE {invoice.invoiceNumber}</Text>
            <Text style={styles.muted}>Status: {invoice.status.toUpperCase()}</Text>
            <Text style={styles.muted}>Issue Date: {invoice.issueDate}</Text>
            <Text style={styles.muted}>Due Date: {invoice.dueDate}</Text>
          </View>
        </View>

        <View style={styles.section}>
          <Text style={{ fontWeight: "bold", marginBottom: 4 }}>Billed To</Text>
          <Text>{invoice.customerSnapshot.name}</Text>
          {invoice.customerSnapshot.companyName ? <Text>{invoice.customerSnapshot.companyName}</Text> : null}
          <Text style={styles.muted}>{invoice.customerSnapshot.email}</Text>
          {invoice.customerSnapshot.billingAddress ? (
            <Text style={styles.muted}>{invoice.customerSnapshot.billingAddress}</Text>
          ) : null}
        </View>

        <View>
          <View style={styles.tableHeader}>
            <Text style={styles.colDesc}>Description</Text>
            <Text style={styles.colQty}>Qty</Text>
            <Text style={styles.colPrice}>Unit Price</Text>
            <Text style={styles.colTotal}>Amount</Text>
          </View>
          {invoice.lineItems.map((item, idx) => (
            <View key={idx} style={styles.tableRow}>
              <Text style={styles.colDesc}>{item.description}</Text>
              <Text style={styles.colQty}>{item.quantity}</Text>
              <Text style={styles.colPrice}>{formatPaise(item.unitPricePaise)}</Text>
              <Text style={styles.colTotal}>{formatPaise(item.totalPaise)}</Text>
            </View>
          ))}
        </View>

        <View style={styles.totalsBox}>
          <View style={styles.totalRow}>
            <Text>Subtotal</Text>
            <Text>{formatPaise(invoice.subtotalPaise)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Discount</Text>
            <Text>-{formatPaise(invoice.discountPaise)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Tax ({(invoice.taxBps / 100).toFixed(2)}%)</Text>
            <Text>{formatPaise(invoice.taxPaise)}</Text>
          </View>
          <View style={styles.grandTotal}>
            <Text>Total</Text>
            <Text>{formatPaise(invoice.totalPaise)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text>Paid</Text>
            <Text>{formatPaise(invoice.paidPaise)}</Text>
          </View>
          <View style={styles.totalRow}>
            <Text style={{ fontWeight: "bold" }}>Balance Due</Text>
            <Text style={{ fontWeight: "bold" }}>{formatPaise(invoice.balanceDuePaise)}</Text>
          </View>
        </View>

        {invoice.notes ? (
          <View style={styles.footer}>
            <Text>Notes: {invoice.notes}</Text>
          </View>
        ) : null}
      </Page>
    </Document>
  );

  return renderToBuffer(doc);
}
