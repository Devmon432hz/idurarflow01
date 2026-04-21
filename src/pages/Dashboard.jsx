import React from "react";
import { base44 } from "@/api/base44Client";
import { useQuery } from "@tanstack/react-query";
import StatCard from "../components/shared/StatCard";
import InvoiceStatusChart from "../components/dashboard/InvoiceStatusChart";
import RevenueChart from "../components/dashboard/RevenueChart";
import RecentActivity from "../components/dashboard/RecentActivity";
import { FileText, Users, CreditCard, Wallet, Receipt } from "lucide-react";
import { useCurrency } from "@/lib/CurrencyContext";

export default function Dashboard() {
    const { fmt } = useCurrency();

    const { data: invoices = [] } = useQuery({
        queryKey: ["invoices"],
        queryFn: () => base44.entities.Invoice.list("-created_date", 100),
    });
    const { data: customers = [] } = useQuery({
        queryKey: ["customers"],
        queryFn: () => base44.entities.Customer.list("-created_date", 100),
    });
    const { data: payments = [] } = useQuery({
        queryKey: ["payments"],
        queryFn: () => base44.entities.Payment.list("-created_date", 100),
    });
    const { data: quotes = [] } = useQuery({
        queryKey: ["quotes"],
        queryFn: () => base44.entities.Quote.list("-created_date", 100),
    });
    const { data: expenses = [] } = useQuery({
        queryKey: ["expenses"],
        queryFn: () => base44.entities.Expense.list("-created_date", 100),
    });

    const totalRevenue = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const totalExpenses = expenses.reduce((sum, e) => sum + (e.amount || 0), 0);
    const unpaidInvoices = invoices.filter((i) => i.status === "pending" || i.status === "overdue");
    const unpaidTotal = unpaidInvoices.reduce((sum, i) => sum + ((i.total || 0) - (i.paid_amount || 0)), 0);

    return (
        <div className="space-y-6">
            <div>
                <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
                <p className="text-muted-foreground mt-1">Welcome back. Here's your business overview.</p>
            </div>

            {/* KPI Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
                <StatCard
                    title="Revenue"
                    value={fmt(totalRevenue)}
                    icon={CreditCard}
                    color="success"
                    trend="up"
                    trendValue="+12%"
                />
                <StatCard
                    title="Expenses"
                    value={fmt(totalExpenses)}
                    icon={Wallet}
                    color="danger"
                />
                <StatCard
                    title="Customers"
                    value={customers.length}
                    icon={Users}
                    color="blue"
                    trend="up"
                    trendValue="+5"
                />
                <StatCard
                    title="Invoices"
                    value={invoices.length}
                    icon={FileText}
                    color="primary"
                />
                <StatCard
                    title="Quotes"
                    value={quotes.length}
                    icon={Receipt}
                    color="purple"
                />
                <StatCard
                    title="Unpaid"
                    value={fmt(unpaidTotal)}
                    icon={FileText}
                    color="warning"
                />
            </div>

            {/* Charts */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <RevenueChart payments={payments} />
                <InvoiceStatusChart invoices={invoices} />
            </div>

            {/* Recent Activity */}
            <RecentActivity invoices={invoices} payments={payments} quotes={quotes} />
        </div>
    );
}