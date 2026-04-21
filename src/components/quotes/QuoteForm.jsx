import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import LineItemsEditor from "../invoices/LineItemsEditor";
import { format } from "date-fns";
import { useCurrency } from "@/lib/CurrencyContext";

export default function QuoteForm({ quote, customers, onSubmit, isSubmitting }) {
    const [form, setForm] = useState({
        quote_number: quote?.quote_number || "",
        customer_id: quote?.customer_id || "",
        date: quote?.date || format(new Date(), "yyyy-MM-dd"),
        expiry_date: quote?.expiry_date || "",
        status: quote?.status || "draft",
        notes: quote?.notes || "",
        items: quote?.items || [],
    });

    const selectedCustomer = customers.find((c) => c.id === form.customer_id);
    const { fmt } = useCurrency();

    const subtotal = form.items.reduce((sum, item) => sum + (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0), 0);
    const taxTotal = form.items.reduce((sum, item) => {
        const base = (parseFloat(item.quantity) || 0) * (parseFloat(item.unit_price) || 0);
        const cgst = parseFloat(item.tax_rate) || 0;
        const sgst = parseFloat(item.sub_tax_rate) || 0;
        return sum + (base * (cgst + sgst)) / 100;
    }, 0);
    const total = subtotal + taxTotal;

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({ ...form, customer_name: selectedCustomer?.name || "", subtotal, tax_total: taxTotal, total });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-2 gap-4">
                <div>
                    <Label>Quote Number</Label>
                    <Input value={form.quote_number} onChange={(e) => setForm({ ...form, quote_number: e.target.value })} placeholder="QT-001" />
                </div>
                <div>
                    <Label>Customer *</Label>
                    <Select value={form.customer_id} onValueChange={(v) => setForm({ ...form, customer_id: v })}>
                        <SelectTrigger><SelectValue placeholder="Select customer" /></SelectTrigger>
                        <SelectContent>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Date *</Label>
                    <Input type="date" value={form.date} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
                </div>
                <div>
                    <Label>Expiry Date</Label>
                    <Input type="date" value={form.expiry_date} onChange={(e) => setForm({ ...form, expiry_date: e.target.value })} />
                </div>
                <div>
                    <Label>Status</Label>
                    <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="accepted">Accepted</SelectItem>
                            <SelectItem value="declined">Declined</SelectItem>
                            <SelectItem value="expired">Expired</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
            </div>

            <LineItemsEditor items={form.items} onChange={(items) => setForm({ ...form, items })} />

            <div className="flex justify-end">
                <div className="w-64 space-y-2 text-sm">
                    <div className="flex justify-between"><span className="text-muted-foreground">Subtotal</span><span>{fmt(subtotal)}</span></div>
                    <div className="flex justify-between"><span className="text-muted-foreground">GST / Tax</span><span>{fmt(taxTotal)}</span></div>
                    <div className="flex justify-between border-t pt-2 font-bold text-base"><span>Total</span><span>{fmt(total)}</span></div>
                </div>
            </div>

            <div><Label>Notes</Label><Textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} /></div>
            <div className="flex justify-end gap-3 pt-2">
                <Button type="submit" disabled={isSubmitting}>{quote ? "Update Quote" : "Create Quote"}</Button>
            </div>
        </form>
    );
}