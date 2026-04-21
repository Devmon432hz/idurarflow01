import React, { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export default function ProductForm({ product, onSubmit, isSubmitting }) {
    const [form, setForm] = useState({
        name: product?.name || "",
        description: product?.description || "",
        category: product?.category || "goods",
        price: product?.price || "",
        tax_rate: product?.tax_rate || 0,
        status: product?.status || "active",
    });

    const handleSubmit = (e) => {
        e.preventDefault();
        onSubmit({ ...form, price: parseFloat(form.price) || 0, tax_rate: parseFloat(form.tax_rate) || 0 });
    };

    return (
        <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                    <Label>Name *</Label>
                    <Input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
                </div>
                <div>
                    <Label>Category</Label>
                    <Select value={form.category} onValueChange={(v) => setForm({ ...form, category: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="goods">Goods</SelectItem>
                            <SelectItem value="service">Service</SelectItem>
                            <SelectItem value="subscription">Subscription</SelectItem>
                            <SelectItem value="digital">Digital</SelectItem>
                            <SelectItem value="other">Other</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Status</Label>
                    <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v })}>
                        <SelectTrigger><SelectValue /></SelectTrigger>
                        <SelectContent>
                            <SelectItem value="active">Active</SelectItem>
                            <SelectItem value="inactive">Inactive</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div>
                    <Label>Price *</Label>
                    <Input type="number" step="0.01" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} required />
                </div>
                <div>
                    <Label>Tax Rate (%)</Label>
                    <Input type="number" step="0.01" value={form.tax_rate} onChange={(e) => setForm({ ...form, tax_rate: e.target.value })} />
                </div>
                <div className="col-span-2">
                    <Label>Description</Label>
                    <Textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={3} />
                </div>
            </div>
            <div className="flex justify-end gap-3 pt-4">
                <Button type="submit" disabled={isSubmitting}>
                    {product ? "Update Product" : "Create Product"}
                </Button>
            </div>
        </form>
    );
}