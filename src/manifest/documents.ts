/**
 * The one document this app declares: the invoice for an order, drawn by
 * Invoices & Receipts (the feature `invoices`). The customer pays when they
 * collect, or by the invoice sent with the delivery; while the order can be
 * paid online, Adminium prints its pay link and the link's QR in the
 * layout's own places for them, and leaves them out otherwise.
 *
 * Each line is a job as the order kept it: how many of what, and its price. A
 * run has one price, never one a piece (500 cards cost 70.96, which is no
 * whole number of pence each), so the quantity stands in the words and the
 * line is one job at its price. A cancelled job is no line. The delivery and
 * the tax are the order's own, under them: the lines, the delivery and the
 * tax come to the total (`goods_net` in `tables.ts`).
 *
 * A cancelled order has no invoice, and one waits while a delivery price is
 * still to agree. What was paid is what came in: money given back later is no
 * part of an invoice.
 */
import { l } from "./labels.ts";

export const DOCUMENTS = [
  {
    kind: "invoice",
    addOn: "invoices",
    table: "orders",
    feature: "invoices",
    name: l("Invoice"),
    where: { column: "invoice_ready", in: [1] },
    mapping: {
      items: {
        collections: [
          {
            table: "jobs",
            via: "order_id",
            orderBy: "position",
            columns: { desc: "parcel_name", rate: "net_price", amount: "net_price" },
            unless: "cancelled_at",
          },
        ],
      },
      customerName: { column: "name" },
      customerLines: { column: "bill_address" },
      customerEmail: { column: "email" },
      // A business customer's own, as they typed it; no row while there is none.
      customerTaxNumber: { column: "vat_id" },
      // Before tax, whether the order's prices include VAT or not.
      subtotal: { column: "goods_net" },
      delivery: { column: "delivery_net" },
      taxRate: { column: "tax_rate" },
      tax: { column: "invoice_tax" },
      total: { column: "total" },
      paid: { column: "paid_in" },
      payments: { collection: { table: "payments", via: "order_id", orderBy: "paid_at", columns: { paidOn: "paid_at", method: "method", amount: "amount" } } },
      balance: { column: "due" },
      reference: { column: "number" },
      issuedAt: { column: "placed_at" },
    },
  },
];
