import React from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import StatusBadge from "@/components/Shared/StatusBadge";
import { ArrowLeft, Building2, User, Mail, Phone, Globe, MapPin, FileText, Receipt } from "lucide-react";
import { useCurrency } from "@/lib/CurrencyContext";

export default function CustomerDetail() {
    const { id } = useParams();
    const navigate = useNavigate();
    const { fmt } = useCurrency();

    const { data: customers = [], isLoading } = useQuery({
        queryKey: ["customer", id],
        queryFn: () => base44.entities.Customer.filter({ id }),
    });
    const customer = customers[0];

    const { data: invoices = [] } = useQuery({
        queryKey: ["customer-invoices", id],
        queryFn: () => base44.entities.Invoice.filter({ customer_id: id }),
        enabled: !!id,
    });

    const { data: quotes = [] } = useQuery({
        queryKey: ["customer-quotes", id],
        queryFn: () => base44.entities.Quote.filter({ customer_id: id }),
        enabled: !!id,
    });

    const { data: people = [] } = useQuery({
        queryKey: ["customer-people", id],
        queryFn: () => base44.entities.Person.filter({ customer_id: id }),
        enabled: !!id,
    });

    const totalRevenue = invoices.filter(i => i.status === "paid").reduce((s, i) => s + (i.total || 0), 0);
    const outstanding = invoices.filter(i => ["pending", "overdue", "partially_paid"].includes(i.status))
        .reduce((s, i) => s + ((i.total || 0) - (i.paid_amount || 0)), 0);

    if (isLoading) return <div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>;
    if (!customer) return <div className="text-center py-20 text-muted-foreground">Customer not found.</div>;

    return (
        <div className="space-y-6 max-w-5xl mx-auto">
            <div className="flex items-center gap-3">
                <Button variant="ghost" onClick={() => navigate("/customers")}>
                    <ArrowLeft className="w-4 h-4 mr-2" /> Back
                </Button>
            </div>

            {/* Header */}
            <div className="bg-card rounded-xl border shadow-sm p-6">
                <div className="flex items-start gap-4">
                    <div className="w-14 h-14 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                        {customer.type === "company" ? <Building2 className="w-7 h-7 text-primary" /> : <User className="w-7 h-7 text-primary" />}
                    </div>
                    <div className="flex-1">
                        <div className="flex items-center gap-3 flex-wrap">
                            <h1 className="text-2xl font-bold">{customer.name}</h1>
                            <StatusBadge status={customer.status} />
                            <Badge variant="outline" className="capitalize">{customer.type}</Badge>
                        </div>
                        <div className="flex flex-wrap gap-4 mt-3 text-sm text-muted-foreground">
                            {customer.email && <span className="flex items-center gap-1"><Mail className="w-3.5 h-3.5" />{customer.email}</span>}
                            {customer.phone && <span className="flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{customer.phone}</span>}
                            {customer.website && <span className="flex items-center gap-1"><Globe className="w-3.5 h-3.5" />{customer.website}</span>}
                            {(customer.city || customer.country) && <span className="flex items-center gap-1"><MapPin className="w-3.5 h-3.5" />{[customer.city, customer.country].filter(Boolean).join(", ")}</span>}
                        </div>
                    </div>
                </div>

                {/* Stats */}
                <div className="grid grid-cols-3 gap-4 mt-6 pt-6 border-t">
                    <div className="text-center">
                        <p className="text-2xl font-bold text-primary">{invoices.length}</p>
                        <p className="text-sm text-muted-foreground">Invoices</p>
                    </div>
                    <div className="text-center">
                        <p className="text-2xl font-bold text-emerald-600">{fmt(totalRevenue)}</p>
                        <p className="text-sm text-muted-foreground">Total Revenue</p>
                    </div>
                    <div className="text-center">
                        <p className="text-2xl font-bold text-orange-500">{fmt(outstanding)}</p>
                        <p className="text-sm text-muted-foreground">Outstanding</p>
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Invoices */}
                <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><FileText className="w-4 h-4 text-primary" />Invoices</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        {invoices.length === 0 ? <p className="text-sm text-muted-foreground">No invoices yet.</p> :
                            invoices.slice(0, 5).map(inv => (
                                <Link key={inv.id} to={`/invoices/${inv.id}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                                    <div>
                                        <p className="text-sm font-medium">{inv.invoice_number || `#${inv.id.slice(-4)}`}</p>
                                        <p className="text-xs text-muted-foreground">{inv.date ? format(new Date(inv.date), "MMM dd, yyyy") : "-"}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-semibold">{fmt(inv.total || 0)}</p>
                                        <StatusBadge status={inv.status} />
                                    </div>
                                </Link>
                            ))
                        }
                    </CardContent>
                </Card>

                {/* Contacts */}
                <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><User className="w-4 h-4 text-primary" />Contacts</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        {people.length === 0 ? <p className="text-sm text-muted-foreground">No contacts linked.</p> :
                            people.map(p => (
                                <div key={p.id} className="flex items-center justify-between p-2 rounded-lg bg-muted/30">
                                    <div>
                                        <p className="text-sm font-medium">{p.first_name} {p.last_name}</p>
                                        <p className="text-xs text-muted-foreground">{p.position}</p>
                                    </div>
                                    <div className="text-right text-xs text-muted-foreground">
                                        {p.email && <p>{p.email}</p>}
                                        {p.phone && <p>{p.phone}</p>}
                                    </div>
                                </div>
                            ))
                        }
                    </CardContent>
                </Card>

                {/* Quotes */}
                <Card>
                    <CardHeader className="pb-3"><CardTitle className="text-base flex items-center gap-2"><Receipt className="w-4 h-4 text-primary" />Quotes</CardTitle></CardHeader>
                    <CardContent className="space-y-2">
                        {quotes.length === 0 ? <p className="text-sm text-muted-foreground">No quotes yet.</p> :
                            quotes.slice(0, 5).map(q => (
                                <Link key={q.id} to={`/quotes/${q.id}`} className="flex items-center justify-between p-2 rounded-lg hover:bg-muted/50 transition-colors">
                                    <div>
                                        <p className="text-sm font-medium">{q.quote_number || `#${q.id.slice(-4)}`}</p>
                                        <p className="text-xs text-muted-foreground">{q.date ? format(new Date(q.date), "MMM dd, yyyy") : "-"}</p>
                                    </div>
                                    <div className="text-right">
                                        <p className="text-sm font-semibold">{fmt(q.total || 0)}</p>
                                        <StatusBadge status={q.status} />
                                    </div>
                                </Link>
                            ))
                        }
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}