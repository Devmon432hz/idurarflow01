import React from "react";
import { useParams, useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import StatusBadge from "@/components/Shared/StatusBadge";
import { ArrowLeft, Printer, Trash2, FilePlus } from "lucide-react";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";
import { useCurrency } from "@/lib/CurrencyContext";

export default function QuoteDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const { fmt, currency } = useCurrency();

    const { data: quote, isLoading } = useQuery({
        queryKey: ["quote", id],
        queryFn: () => base44.entities.Quote.filter({ id }),
        select: (data) => data[0],
    });

    const updateMutation = useMutation({
        mutationFn: (data) => base44.entities.Quote.update(id, data),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ["quote", id] });
            queryClient.invalidateQueries({ queryKey: ["quotes"] });
            toast.success("Quote updated");
        },
    });

    const deleteMutation = useMutation({
        mutationFn: () => base44.entities.Quote.delete(id),
        onSuccess: () => { navigate("/quotes"); toast.success("Quote deleted"); },
    });

    const convertToInvoice = async () => {
        const invoiceData = {
            invoice_number: `INV-${Date.now().toString().slice(-6)}`,
            customer_id: quote.customer_id,
            customer_name: quote.customer_name,
            date: format(new Date(), "yyyy-MM-dd"),
            due_date: "",
            items: quote.items,
            subtotal: quote.subtotal,
            tax_total: quote.tax_total,
            total: quote.total,
            paid_amount: 0,
            status: "pending",
            notes: quote.notes,
            currency: quote.currency,
        };
        await base44.entities.Invoice.create(invoiceData);
        await base44.entities.Quote.update(id, { status: "accepted" });
        queryClient.invalidateQueries({ queryKey: ["invoices"] });
        queryClient.invalidateQueries({ queryKey: ["quotes"] });
        toast.success("Quote converted to invoice!");
        navigate("/invoices");
    };

    if (isLoading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
    if (!quote) return <div className="text-center py-20 text-muted-foreground">Quote not found.</div>;

    return (
        <div className="space-y-4 max-w-4xl mx-auto">
            <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                <Button variant="ghost" onClick={() => navigate("/quotes")}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                </Button>
                <div className="flex items-center gap-2 flex-wrap">
                    <Select value={quote.status} onValueChange={(v) => updateMutation.mutate({ status: v })}>
                        <SelectTrigger className="w-40 h-9"><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="draft">Draft</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                            <SelectItem value="accepted">Accepted</SelectItem>
                            <SelectItem value="declined">Declined</SelectItem>
                            <SelectItem value="expired">Expired</SelectItem>
                        </SelectContent>
                    </Select>
                    <Button variant="outline" size="sm" onClick={() => window.print()}>
                        <Printer className="w-4 h-4 mr-2" /> Print
                    </Button>
                    <Button size="sm" onClick={convertToInvoice}>
                        <FilePlus className="w-4 h-4 mr-2" /> Convert to Invoice
                    </Button>
                    <Button variant="destructive" size="sm" onClick={() => { if (confirm("Delete this quote?")) deleteMutation.mutate(); }}>
                        <Trash2 className="w-4 h-4 mr-2" /> Delete
                    </Button>
                </div>
            </div>

            <div className="bg-white rounded-xl border shadow-sm p-8 space-y-8">
                <div className="flex justify-between items-start">
                    <div>
                        <div className="text-2xl font-bold text-purple-600">QUOTE</div>
                        <div className="text-3xl font-bold text-foreground mt-1">{quote.quote_number || `#${quote.id.slice(-6).toUpperCase()}`}</div>
                    </div>
                    <StatusBadge status={quote.status} />
                </div>

                <div className="grid grid-cols-2 gap-8">
                    <div>
                        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-2">Prepared For</p>
                        <p className="font-semibold text-lg">{quote.customer_name}</p>
                    </div>
                    <div className="text-right space-y-1">
                        <div className="flex justify-end gap-4 text-sm">
                            <span className="text-muted-foreground">Quote Date</span>
                            <span className="font-medium">{quote.date ? format(new Date(quote.date), "MMM dd, yyyy") : "-"}</span>
                        </div>
                        <div className="flex justify-end gap-4 text-sm">
                            <span className="text-muted-foreground">Valid Until</span>
                            <span className="font-medium">{quote.expiry_date ? format(new Date(quote.expiry_date), "MMM dd, yyyy") : "-"}</span>
                        </div>
                        <div className="flex justify-end gap-4 text-sm">
                            <span className="text-muted-foreground">Currency</span>
                            <span className="font-medium">{currency}</span>
                        </div>
                    </div>
                </div>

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
                            {(quote.items || []).map((item, i) => {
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

                <div className="flex justify-end">
                    <div className="w-64 space-y-2 text-sm">
                        <div className="flex justify-between text-muted-foreground">
                            <span>Subtotal</span><span>{fmt(quote.subtotal || 0)}</span>
                        </div>
                        <div className="flex justify-between text-muted-foreground">
                            <span>GST / Tax</span><span>{fmt(quote.tax_total || 0)}</span>
                        </div>
                        <div className="flex justify-between font-bold text-lg border-t pt-2">
                            <span>Total</span><span>{fmt(quote.total || 0)}</span>
                        </div>
                    </div>
                </div>

                {quote.notes && (
                    <div className="border-t pt-4">
                        <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">Notes</p>
                        <p className="text-sm">{quote.notes}</p>
                    </div>
                )}
            </div>
        </div>
    );
}