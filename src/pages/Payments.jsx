import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DataTable from "../components/shared/DataTable";
import FormModal from "../components/shared/FormModal";
import PaymentForm from "../components/payments/PaymentForm";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useCurrency } from "@/lib/CurrencyContext";

export default function Payments() {
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const queryClient = useQueryClient();
    const { fmt } = useCurrency();

    const { data: payments = [], isLoading } = useQuery({
        queryKey: ["payments"],
        queryFn: () => base44.entities.Payment.list("-created_date"),
    });
    const { data: invoices = [] } = useQuery({
        queryKey: ["invoices"],
        queryFn: () => base44.entities.Invoice.list(),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Payment.create(data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["payments"] }); setModalOpen(false); setEditing(null); },
    });
    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Payment.update(id, data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["payments"] }); setModalOpen(false); setEditing(null); },
    });
    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.Payment.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["payments"] }); setDeleteId(null); },
    });

    const columns = [
        { key: "payment_number", label: "Number", render: (row) => <span className="font-medium">{row.payment_number || `#${String(row.id).slice(-4)}`}</span> },
        { key: "invoice_number", label: "Invoice", render: (row) => <span>{row.invoice_number || "-"}</span> },
        { key: "customer_name", label: "Customer" },
        { key: "amount", label: "Amount", render: (row) => <span className="font-semibold text-emerald-600">{fmt(row.amount || 0)}</span> },
        { key: "date", label: "Date", render: (row) => row.date ? format(new Date(row.date), "MMM dd, yyyy") : "-" },
        { key: "method", label: "Method", render: (row) => <Badge variant="outline" className="capitalize">{(row.method || "").replace(/_/g, " ")}</Badge> },
        {
            key: "actions", label: "",
            render: (row) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setEditing(row); setModalOpen(true); }}><Pencil className="w-3.5 h-3.5" /></Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteId(row.id); }}><Trash2 className="w-3.5 h-3.5" /></Button>
                </div>
            ),
        },
    ];

    return (
        <div>
            <DataTable title="Payments" columns={columns} data={payments} isLoading={isLoading} searchField="customer_name" onAdd={() => { setEditing(null); setModalOpen(true); }} addLabel="Record Payment" emptyMessage="No payments yet." />
            <FormModal open={modalOpen} onOpenChange={setModalOpen} title={editing ? "Edit Payment" : "Record Payment"}>
                <PaymentForm payment={editing} invoices={invoices} onSubmit={(data) => editing ? updateMutation.mutate({ id: editing.id, data }) : createMutation.mutate(data)} isSubmitting={createMutation.isPending || updateMutation.isPending} />
            </FormModal>
            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Payment?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}