import React, { useRef } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/Shared/StatusBadge";
import { ArrowLeft, Printer, Trash2 } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useCurrency } from "@/lib/CurrencyContext";

export default function InvoiceDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const printRef = useRef();
    const { fmt, currency } = useCurrency();

    const { data: invoice, isLoading } = useQuery({
        queryKey: ["invoice", id],
        queryFn: () => base44.entities.Invoice.filter({ id }),
        select: (data) => data[0],
    });

    const updateMutation = useMutation({
        mutationFn: (data) => base44.entities.Invoice.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["invoice", id] });
            queryClient.invalidateQueries({ queryKey: ["invoices"] });
            toast.success("Invoice updated");
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => base44.entities.Invoice.delete(id),
        onSuccess: () => { navigate("/invoices"); toast.success("Invoice deleted"); },
    });

    if (isLoading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
    if (!invoice) return <div className="text-center py-20 text-muted-foreground">Invoice not found.</div>;

    return (
        <div className="space-y-4 max-w-4xl mx-auto">
            {/* Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <Button variant="ghost" onClick={() => navigate("/invoices")}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                </Button>
                <div className="flex items-center gap-2 flex-wrap">
                    <Select value={invoice.status} onValueChange={(v) => updateMutation.mutate({ status: v })}>
                        <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="paid">Paid</SelectItem>
                            <SelectItem value="partially_paid">Partially Paid</SelectItem>
                            <SelectItem value="overdue">Overdue</SelectItem>
                            <SelectItem value="cancelled">Cancelled</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="w-4 h-4 mr-2" /> Print
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => { if (confirm("Delete this invoice?")) deleteMutation.mutate(); }}>
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                    </Button>
                </div>
            </div>

            {/* Invoice Document */}
            <div ref={printRef} className="bg-white rounded-xl border shadow-sm p-8 space-y-8">
                {/* Header */}
                <div className="flex justify-between items-start">
                    <div>
                        <div className="text-2xl font-bold text-primary">INVOICE</div>
                        <div className="text-3xl font-bold text-foreground mt-1">{invoice.invoice_number || `#${invoice.id.slice(-6).toUpperCase()}`}</div>
                    </div>
                    <div className="text-right">
                        <StatusBadge status={invoice.status} />
                    </div>
                </div>

                {/* Dates & Customer */}
                <div className="grid grid-cols-2 gap-8">
                    <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Bill To</p>
                        <p className="font-semibold text-lg">{invoice.customer_name}</p>
                    </div>
                    <div className="text-right space-y-1">
                        <div className="flex justify-end gap-4 text-sm">
                            <span className="text-muted-foreground">Invoice Date</span>
                            <span className="font-medium">{invoice.date ? format(new Date(invoice.date), "MMM dd, yyyy") : "-"}</span>
                        </div>
                        <div className="flex justify-end gap-4 text-sm">
                            <span className="text-muted-foreground">Due Date</span>
                            <span className="font-medium">{invoice.due_date ? format(new Date(invoice.due_date), "MMM dd, yyyy") : "-"}</span>
                        </div>
                        <div className="flex justify-end gap-4 text-sm">
                            <span className="text-muted-foreground">Currency</span>
                            <span className="font-medium">{currency}</span>
                        </div>
                    </div>
                </div>

                {/* Line Items */}
                <div>
                    <table className="w-full text-sm">
                        <thead>
                            <tr className="bg-muted/50 border-y">
                                <th className="text-left py-3 px-4 font-semibold text-muted-foreground">Item</th>
                                <th className="text-right py-3 px-4 font-semibold text-muted-foreground">Qty</th>
                                <th className="text-right py-3 px-4 font-semibold text-muted-foreground">Unit Price</th>
                                <th className="text-right py-3 px-4 font-semibold text-muted-foreground">Tax %</th>
                                <th className="text-right py-3 px-4 font-semibold text-muted-foreground">Sub Tax %</th>
                                <th className="text-right py-3 px-4 font-semibold text-muted-foreground">Total</th>
                            </tr>
                        </thead>
                        <tbody>
                            {(invoice.items || []).map((item, i) => {
                                const qty = parseFloat(item.quantity) || 0;
                                const price = parseFloat(item.unit_price) || 0;
                                const tax = parseFloat(item.tax_rate) || 0;
                                const subTax = parseFloat(item.sub_tax_rate) || 0;
                                const lineTotal = qty * price * (1 + (tax + subTax) / 100);
                                return (
                                    <tr key={i} className="border-b">
                                        <td className="py-3 px-4">
                                            <div className="font-medium">{item.product_name}</div>
                                            {item.description && <div className="text-muted-foreground text-xs">{item.description}</div>}
                                        </td>
                                        <td className="py-3 px-4 text-right">{item.quantity}</td>
                                        <td className="py-3 px-4 text-right">{fmt(price)}</td>
                                        <td className="py-3 px-4 text-right">{tax}%</td>
                                        <td className="py-3 px-4 text-right">{subTax}%</td>
                                        <td className="py-3 px-4 text-right font-semibold">{fmt(lineTotal)}</td>
                                    </tr>
                                );
                            })}
                        </tbody>
                    </table>
                </div>

                {/* Totals */}
                <div className="flex justify-end">
                    <div className="w-64 space-y-2 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                            <span>Subtotal</span><span>{fmt(invoice.subtotal || 0)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                            <span>GST / Tax</span><span>{fmt(invoice.tax_total || 0)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-lg border-t pt-2">
                            <span>Total</span><span>{fmt(invoice.total || 0)}</span>
                        </div>
                        {(invoice.paid_amount || 0) > 0 && (
                            <>
                                <div className="flex justify-between text-emerald-600">
                                    <span>Paid</span><span>{fmt(invoice.paid_amount || 0)}</span>
                                </div>
                                <div className="flex justify-between font-bold text-orange-600 border-t pt-2">
                                    <span>Balance Due</span><span>{fmt((invoice.total || 0) - (invoice.paid_amount || 0))}</span>
                                </div>
                            </>
                        )}
                    </div>
                </div>

                {/* Notes */}
                {invoice.notes && (
                    <div className="border-t pt-4">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Notes</p>
                        <p className="text-sm">{invoice.notes}</p>
                    </div>
                )}
            </div>
        </div>
    );
}