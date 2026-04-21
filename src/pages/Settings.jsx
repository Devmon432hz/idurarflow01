import React, { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import { Building2, IndianRupee, Globe, Loader2, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";

const API_BASE = import.meta.env.VITE_API_BASE || "http://localhost:3001";

const Section = ({ icon: Icon, title, children }) => (
    <Card>
        <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
                <Icon className="w-4 h-4 text-primary" />
                {title}
            </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">{children}</CardContent>
    </Card>
);

const Field = ({ label, children }) => (
    <div className="space-y-1.5">
        <Label className="text-sm">{label}</Label>
        {children}
    </div>
);

async function apiFetch(path, options = {}) {
    const token = localStorage.getItem("iduara_token");
    const headers = { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}), ...options.headers };
    const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
    if (!res.ok) { const b = await res.json().catch(() => ({})); throw new Error(b.error || `HTTP ${res.status}`); }
    return res.json();
}

export default function Settings() {
    const [isSaving, setIsSaving] = useState(false);
    const [isLoading, setIsLoading] = useState(true);

    const [company, setCompany] = useState({
        company_name: "My Company",
        company_email: "",
        company_phone: "",
        company_address: "",
        company_city: "",
        company_country: "India",
        company_website: "",
        company_tax_id: "",
    });

    const [preferences, setPreferences] = useState({
        currency: "INR",
        language: "en",
        date_format: "DD/MM/YYYY",
        invoice_prefix: "INV-",
        quote_prefix: "QT-",
        payment_prefix: "PAY-",
    });

    // Load settings from backend on mount
    useEffect(() => {
        apiFetch("/api/settings")
            .then((data) => {
                setCompany({
                    company_name:    data.company_name    || "My Company",
                    company_email:   data.company_email   || "",
                    company_phone:   data.company_phone   || "",
                    company_address: data.company_address || "",
                    company_city:    data.company_city    || "",
                    company_country: data.company_country || "India",
                    company_website: data.company_website || "",
                    company_tax_id:  data.company_tax_id  || "",
                });
                setPreferences({
                    currency:        data.currency        || "INR",
                    language:        data.language        || "en",
                    date_format:     data.date_format     || "DD/MM/YYYY",
                    invoice_prefix:  data.invoice_prefix  || "INV-",
                    quote_prefix:    data.quote_prefix    || "QT-",
                    payment_prefix:  data.payment_prefix  || "PAY-",
                });
            })
            .catch((err) => toast.error(`Failed to load settings: ${err.message}`))
            .finally(() => setIsLoading(false));
    }, []);

    const handleSave = async () => {
        setIsSaving(true);
        try {
            await apiFetch("/api/settings", {
                method: "PUT",
                body: JSON.stringify({ ...company, ...preferences }),
            });
            toast.success("Settings saved successfully");
        } catch (err) {
            toast.error(`Failed to save: ${err.message}`);
        } finally {
            setIsSaving(false);
        }
    };

    if (isLoading) {
        return (
            <div className="flex items-center justify-center h-64">
                <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
        );
    }

    return (
        <div className="space-y-6 max-w-3xl">
            <div>
                <h1 className="text-2xl font-bold tracking-tight">Settings</h1>
                <p className="text-muted-foreground text-sm mt-1">Manage your company profile and application preferences.</p>
            </div>

            {/* Company Info */}
            <Section icon={Building2} title="Company Information">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Company Name">
                        <Input value={company.company_name} onChange={e => setCompany({ ...company, company_name: e.target.value })} />
                    </Field>
                    <Field label="Email">
                        <Input type="email" value={company.company_email} onChange={e => setCompany({ ...company, company_email: e.target.value })} />
                    </Field>
                    <Field label="Phone">
                        <Input value={company.company_phone} onChange={e => setCompany({ ...company, company_phone: e.target.value })} placeholder="+91 98765-43210" />
                    </Field>
                    <Field label="GST / Tax ID">
                        <Input value={company.company_tax_id} onChange={e => setCompany({ ...company, company_tax_id: e.target.value })} placeholder="22AAAAA0000A1Z5" />
                    </Field>
                    <Field label="Website">
                        <Input value={company.company_website} onChange={e => setCompany({ ...company, company_website: e.target.value })} placeholder="https://yourcompany.com" />
                    </Field>
                    <Field label="Country">
                        <Input value={company.company_country} onChange={e => setCompany({ ...company, company_country: e.target.value })} />
                    </Field>
                    <Field label="City">
                        <Input value={company.company_city} onChange={e => setCompany({ ...company, company_city: e.target.value })} />
                    </Field>
                    <Field label="Address">
                        <Input value={company.company_address} onChange={e => setCompany({ ...company, company_address: e.target.value })} placeholder="123 Main Street" />
                    </Field>
                </div>
            </Section>

            {/* Currency & Locale */}
            <Section icon={IndianRupee} title="Currency & Locale">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <Field label="Currency">
                        <Select value={preferences.currency} onValueChange={v => setPreferences({ ...preferences, currency: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="INR">INR — Indian Rupee ₹</SelectItem>
                                <SelectItem value="USD">USD — US Dollar $</SelectItem>
                                <SelectItem value="EUR">EUR — Euro €</SelectItem>
                                <SelectItem value="GBP">GBP — British Pound £</SelectItem>
                                <SelectItem value="AUD">AUD — Australian Dollar</SelectItem>
                                <SelectItem value="JPY">JPY — Japanese Yen ¥</SelectItem>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field label="Language">
                        <Select value={preferences.language} onValueChange={v => setPreferences({ ...preferences, language: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="en">English</SelectItem>
                                <SelectItem value="hi">Hindi</SelectItem>
                                <SelectItem value="es">Spanish</SelectItem>
                                <SelectItem value="fr">French</SelectItem>
                            </SelectContent>
                        </Select>
                    </Field>
                    <Field label="Date Format">
                        <Select value={preferences.date_format} onValueChange={v => setPreferences({ ...preferences, date_format: v })}>
                            <SelectTrigger><SelectValue /></SelectTrigger>
                            <SelectContent>
                                <SelectItem value="DD/MM/YYYY">DD/MM/YYYY</SelectItem>
                                <SelectItem value="MM/DD/YYYY">MM/DD/YYYY</SelectItem>
                                <SelectItem value="YYYY-MM-DD">YYYY-MM-DD</SelectItem>
                            </SelectContent>
                        </Select>
                    </Field>
                </div>
            </Section>

            {/* Document Numbering */}
            <Section icon={Globe} title="Document Numbering">
                <p className="text-sm text-muted-foreground">Prefix used when auto-generating document numbers.</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <Field label="Invoice Prefix">
                        <Input value={preferences.invoice_prefix} onChange={e => setPreferences({ ...preferences, invoice_prefix: e.target.value })} />
                    </Field>
                    <Field label="Quote Prefix">
                        <Input value={preferences.quote_prefix} onChange={e => setPreferences({ ...preferences, quote_prefix: e.target.value })} />
                    </Field>
                    <Field label="Payment Prefix">
                        <Input value={preferences.payment_prefix} onChange={e => setPreferences({ ...preferences, payment_prefix: e.target.value })} />
                    </Field>
                </div>
            </Section>

            {/* Save */}
            <div className="flex justify-end">
                <Button onClick={handleSave} disabled={isSaving} className="px-8 gap-2">
                    {isSaving
                        ? <><Loader2 className="w-4 h-4 animate-spin" /> Saving…</>
                        : <><CheckCircle2 className="w-4 h-4" /> Save Settings</>
                    }
                </Button>
            </div>
        </div>
    );
}