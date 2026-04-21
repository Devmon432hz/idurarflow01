import React from "react";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { format, subMonths, startOfMonth, endOfMonth, isWithinInterval } from "date-fns";
import { useCurrency } from "@/lib/CurrencyContext";

export default function RevenueChart({ payments }) {
    const { symbol } = useCurrency();
    const months = Array.from({ length: 6 }, (_, i) => {
        const date = subMonths(new Date(), 5 - i);
        return {
            month: format(date, "MMM"),
            start: startOfMonth(date),
            end: endOfMonth(date),
            revenue: 0,
        };
    });

    payments.forEach((p) => {
        if (!p.date) return;
        const pDate = new Date(p.date);
        months.forEach((m) => {
            if (isWithinInterval(pDate, { start: m.start, end: m.end })) {
                m.revenue += p.amount || 0;
            }
        });
    });

    const data = months.map((m) => ({
        name: m.month,
        revenue: Math.round(m.revenue * 100) / 100,
    }));

    return (
        <Card className="h-full">
            <CardHeader>
                <CardTitle className="text-lg">Revenue (6 months)</CardTitle>
            </CardHeader>
            <CardContent>
                <ResponsiveContainer width="100%" height={240}>
                    <AreaChart data={data}>
                        <defs>
                            <linearGradient id="revenueGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="5%" stopColor="hsl(221, 83%, 53%)" stopOpacity={0.2} />
                                <stop offset="95%" stopColor="hsl(221, 83%, 53%)" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" fontSize={12} tickLine={false} axisLine={false} />
                        <YAxis fontSize={12} tickLine={false} axisLine={false} tickFormatter={(v) => `${symbol}${v}`} />
                        <Tooltip
                            contentStyle={{
                                borderRadius: "8px",
                                border: "1px solid #e2e8f0",
                                boxShadow: "0 4px 6px -1px rgba(0,0,0,.1)",
                            }}
                            formatter={(value) => [`${symbol}${value.toLocaleString()}`, "Revenue"]}
                        />
                        <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="hsl(221, 83%, 53%)"
                            strokeWidth={2}
                            fill="url(#revenueGrad)"
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}