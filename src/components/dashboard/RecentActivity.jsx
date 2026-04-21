import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { FileText, CreditCard, Receipt } from "lucide-react";
import StatusBadge from "../shared/StatusBadge";
import { useCurrency } from "@/lib/CurrencyContext";

export default function RecentActivity({ invoices, payments, quotes }) {
    const { fmt } = useCurrency();
    const activities = [
        ...invoices.slice(0, 5).map((i) => ({
            type: "invoice",
            icon: FileText,
            label: `Invoice ${i.invoice_number || "#" + String(i.id).slice(-4)}`,
            detail: i.customer_name || "Customer",
            amount: i.total,
            status: i.status,
            date: i.created_date,
        })),
        ...payments.slice(0, 5).map((p) => ({
            type: "payment",
            icon: CreditCard,
            label: `Payment ${p.payment_number || "#" + String(p.id).slice(-4)}`,
            detail: p.customer_name || "Customer",
            amount: p.amount,
            date: p.created_date,
        })),
        ...quotes.slice(0, 5).map((q) => ({
            type: "quote",
            icon: Receipt,
            label: `Quote ${q.quote_number || "#" + String(q.id).slice(-4)}`,
            detail: q.customer_name || "Customer",
            amount: q.total,
            status: q.status,
            date: q.created_date,
        })),
    ]
        .sort((a, b) => new Date(b.date) - new Date(a.date))
        .slice(0, 8);

    return (
        <Card>
            <CardHeader>
                <CardTitle className="text-lg">Recent Activity</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
                {activities.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">No recent activity</p>
                ) : (
                    activities.map((a, i) => (
                        <div key={i} className="flex items-center gap-3 py-2">
                            <div className="p-2 rounded-lg bg-primary/10">
                                <a.icon className="w-4 h-4 text-primary" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-sm font-medium truncate">{a.label}</p>
                                <p className="text-xs text-muted-foreground">{a.detail}</p>
                            </div>
                            <div className="text-right">
                                {a.amount != null && (
                                    <p className="text-sm font-semibold">{fmt(a.amount)}</p>
                                )}
                                {a.status && <StatusBadge status={a.status} />}
                            </div>
                        </div>
                    ))
                )}
            </CardContent>
        </Card>
    );
}