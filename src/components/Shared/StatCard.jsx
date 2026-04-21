import React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { TrendingUp, TrendingDown } from "lucide-react";

export default function StatCard({ title, value, icon: Icon, trend, trendValue, color = "primary" }) {
    const colorClasses = {
        primary: "bg-primary/10 text-primary",
        success: "bg-emerald-50 text-emerald-600",
        warning: "bg-amber-50 text-amber-600",
        danger: "bg-red-50 text-red-600",
        purple: "bg-violet-50 text-violet-600",
        blue: "bg-blue-50 text-blue-600",
    };

    return (
        <Card className="p-6 hover:shadow-md transition-shadow duration-200">
            <div className="flex items-start justify-between">
                <div className="space-y-2">
                    <p className="text-sm font-medium text-muted-foreground">{title}</p>
                    <p className="text-3xl font-bold tracking-tight">{value}</p>
                    {trendValue && (
                        <div className="flex items-center gap-1 text-xs">
                            {trend === "up" ? (
                                <TrendingUp className="w-3.5 h-3.5 text-emerald-500" />
                            ) : (
                                <TrendingDown className="w-3.5 h-3.5 text-red-500" />
                            )}
                            <span className={cn(trend === "up" ? "text-emerald-500" : "text-red-500", "font-medium")}>
                                {trendValue}
                            </span>
                            <span className="text-muted-foreground">this month</span>
                        </div>
                    )}
                </div>
                <div className={cn("p-3 rounded-xl", colorClasses[color])}>
                    <Icon className="w-5 h-5" />
                </div>
            </div>
        </Card>
    );
}