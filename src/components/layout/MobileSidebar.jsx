import React, { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
    LayoutDashboard, FileText, Users, ShoppingCart, Receipt,
    CreditCard, Wallet, UserCircle, Settings, Menu, Mountain,
} from "lucide-react";
import { cn } from "@/lib/utils";

const navItems = [
    { label: "Dashboard", icon: LayoutDashboard, path: "/" },
    { label: "Customers", icon: Users, path: "/customers" },
    { label: "People", icon: UserCircle, path: "/people" },
    { label: "Products", icon: ShoppingCart, path: "/products" },
    { label: "Invoices", icon: FileText, path: "/invoices" },
    { label: "Quotes", icon: Receipt, path: "/quotes" },
    { label: "Payments", icon: CreditCard, path: "/payments" },
    { label: "Expenses", icon: Wallet, path: "/expenses" },
    { label: "Settings", icon: Settings, path: "/settings" },
];

export default function MobileSidebar() {
    const [open, setOpen] = useState(false);
    const location = useLocation();

    return (
        <Sheet open={open} onOpenChange={setOpen}>
            <SheetTrigger asChild>
                <Button variant="ghost" size="icon" className="lg:hidden">
                    <Menu className="w-5 h-5" />
                </Button>
            </SheetTrigger>
            <SheetContent side="left" className="w-64 p-0 bg-sidebar text-sidebar-foreground border-sidebar-border">
                <div className="flex items-center gap-3 px-5 h-16 border-b border-sidebar-border">
                    <div className="w-8 h-8 rounded-lg bg-sidebar-primary flex items-center justify-center shrink-0">
                        <Mountain className="w-4 h-4 text-sidebar-primary-foreground" />
                    </div>
                    <span className="font-bold text-lg tracking-tight">ERP / CRM</span>
                </div>
                <nav className="flex-1 py-4 px-3 space-y-1">
                    {navItems.map((item) => {
                        const isActive = item.path === "/" ? location.pathname === "/" : location.pathname.startsWith(item.path);
                        return (
                            <Link
                                key={item.path}
                                to={item.path}
                                onClick={() => setOpen(false)}
                                className={cn(
                                    "flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all",
                                    isActive
                                        ? "bg-sidebar-primary text-sidebar-primary-foreground"
                                        : "text-sidebar-foreground/70 hover:text-sidebar-foreground hover:bg-sidebar-accent"
                                )}
                            >
                                <item.icon className="w-5 h-5 shrink-0" />
                                {item.label}
                            </Link>
                        );
                    })}
                </nav>
            </SheetContent>
        </Sheet>
    );
}