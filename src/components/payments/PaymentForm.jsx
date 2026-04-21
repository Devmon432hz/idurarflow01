import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { format } from "date-fns";

export default function PaymentForm({ payment, invoices, onSubmit, isSubmitting }) {
    const [form, setForm] = useState({
        payment_number: payment?.payment_number || "",
        invoice_id: payment?.invoice_id || "",
        amount: payment?.amount || payment?.amount_inr || "",
        date: payment?.date || format(new Date(), "yyyy-MM-dd"),
        method: payment?.method || "bank_transfer",
        reference: payment?.reference || "",
        notes: payment?.notes || "",
    });

    const selectedInvoice = invoices.find((i) => i.id === form.invoice_id);

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({
            ...form,
            amount: parseFloat(form.amount) || 0,
            invoice_number: selectedInvoice?.invoice_number || "",
            customer_id: selectedInvoice?.customer_id || "",
            customer_name: selectedInvoice?.customer_name || "",
        });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <Label>Payment Number</Label>
                    <Input value={form.payment_number} onChange={(e) => setForm({ ...form, payment_number: e.target.value })} placeholder="PAY-001 (auto-generated if blank)" />
                </div>
                <div>
                    <Label>Invoice *</Label>
                    <Select value={form.invoice_id} onValueChange={(v) => setForm({ ...form, invoice_id: v })}>
                        <SelectTrigger><SelectValue placeholder="Select invoice" /></SelectTrigger>
                        <SelectContent>
                            {invoices.map((i) => (
                                <SelectItem key={i.id} value={i.id}>
                                    {i.invoice_number || `#${String(i.id).slice(-4)}`} — {i.customer_name} (₹{(i.total || 0).toFixed(2)})
                                </SelectItem>
                            ))}
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Amount (₹) *</Label>
                    <Input type="number" step="0.01" min="0" value={form.amount} onChange={(e) => setForm({ ...form, amount: e.target.value })} required placeholder="0.00" />
                </div>
                <div>
                    <Label>Date *</Label>
                    <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                </div>
                <div>
                    <Label>Method</Label>
                    <Select value={form.method} onValueChange={(v) => setForm({ ...form, method: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="cash">Cash</SelectItem>
                            <SelectItem value="bank_transfer">Bank Transfer / NEFT / RTGS</SelectItem>
                            <SelectItem value="upi">UPI</SelectItem>
                            <SelectItem value="credit_card">Credit Card</SelectItem>
                            <SelectItem value="check">Cheque</SelectItem>
                            <SelectItem value="online">Online / Net Banking</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Reference / UTR No.</Label>
                    <Input value={form.reference} onChange={(e) => setForm({ ...form, reference: e.target.value })} placeholder="Transaction / UTR / UPI Ref ID" />
                </div>
                <div className="col-span-2">
                    <Label>Notes</Label>
                    <Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} />
                </div>
            </div>
            {selectedInvoice && (
                <div className="rounded-lg bg-muted/50 px-4 py-3 text-sm flex justify-between">
                    <span className="text-muted-foreground">Invoice Balance Due</span>
                    <span className="font-semibold text-orange-600">
                        ₹{Math.max(0, (selectedInvoice.total || 0) - (selectedInvoice.paid_amount || 0)).toFixed(2)}
                    </span>
                </div>
            )}
            <div className="flex justify-end gap-3 pt-2">
                <Button type="submit" disabled={isSubmitting}>
                    {payment ? "Update Payment" : "Record Payment"}
                </Button>
            </div>
        </form>
    );
}