import React from "react";
import { Outlet } from "react-router-dom";
import Sidebar from "./Sidebar";
import TopBar from "./TopBar";

export default function AppLayout() {
    return (
        <div className="min-h-screen bg-background">
            {/* Sidebar - hidden on mobile, visible on desktop */}
            <div className="hidden lg:block">
                <Sidebar />
            </div>
            <div className="lg:ml-[256px] transition-all duration-200">
                <TopBar />
                <main className="p-4 md:p-6">
                    <Outlet />
                </main>
            </div>
        </div>
    );
}