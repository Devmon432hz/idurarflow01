import React from "react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

const statusStyles = {
    draft: "bg-slate-100 text-slate-600 border-slate-200",
    pending: "bg-amber-50 text-amber-700 border-amber-200",
    paid: "bg-emerald-50 text-emerald-700 border-emerald-200",
    partially_paid: "bg-sky-50 text-sky-700 border-sky-200",
    overdue: "bg-red-50 text-red-700 border-red-200",
    cancelled: "bg-slate-100 text-slate-500 border-slate-200",
    active: "bg-emerald-50 text-emerald-700 border-emerald-200",
    inactive: "bg-slate-100 text-slate-500 border-slate-200",
    accepted: "bg-emerald-50 text-emerald-700 border-emerald-200",
    declined: "bg-red-50 text-red-700 border-red-200",
    expired: "bg-orange-50 text-orange-700 border-orange-200",
    approved: "bg-emerald-50 text-emerald-700 border-emerald-200",
    rejected: "bg-red-50 text-red-700 border-red-200",
};

export default function StatusBadge({ status }) {
    if (!status) return null;
    const label = status.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase());
    return (
        <Badge
            variant="outline"
            className={cn("font-medium text-xs px-2.5 py-0.5 capitalize", statusStyles[status] || "")}
        >
            {label}
        </Badge>
    );
}