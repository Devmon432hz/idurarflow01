import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "react-router-dom";
import DataTable from "../components/shared/DataTable";
import StatusBadge from "../components/shared/StatusBadge";
import FormModal from "../components/shared/FormModal";
import InvoiceForm from "../components/invoices/InvoiceForm";
import { format } from "date-fns";
import { Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useCurrency } from "@/lib/CurrencyContext";

export default function Invoices() {
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const queryClient = useQueryClient();
    const navigate = useNavigate();
    const { fmt } = useCurrency();

    const { data: invoices = [], isLoading } = useQuery({
        queryKey: ["invoices"],
        queryFn: () => base44.entities.Invoice.list("-created_date"),
    });
    const { data: customers = [] } = useQuery({
        queryKey: ["customers"],
        queryFn: () => base44.entities.Customer.list(),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Invoice.create(data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["invoices"] }); setModalOpen(false); setEditing(null); },
    });
    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Invoice.update(id, data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["invoices"] }); setModalOpen(false); setEditing(null); },
    });
    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.Invoice.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["invoices"] }); setDeleteId(null); },
    });

    const columns = [
        { key: "invoice_number", label: "Number", render: (row) => <span className="font-medium">{row.invoice_number || `#${String(row.id).slice(-4)}`}</span> },
        { key: "customer_name", label: "Customer" },
        { key: "date", label: "Date", render: (row) => row.date ? format(new Date(row.date), "MMM dd, yyyy") : "-" },
        { key: "due_date", label: "Due", render: (row) => row.due_date ? format(new Date(row.due_date), "MMM dd, yyyy") : "-" },
        { key: "total", label: "Total", render: (row) => <span className="font-semibold">{fmt(row.total || 0)}</span> },
        { key: "paid_amount", label: "Paid", render: (row) => <span className="text-emerald-600">{fmt(row.paid_amount || 0)}</span> },
        { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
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
            <DataTable title="Invoices" columns={columns} data={invoices} isLoading={isLoading} searchField="customer_name" onAdd={() => { setEditing(null); setModalOpen(true); }} addLabel="New Invoice" emptyMessage="No invoices yet." onRowClick={(row) => navigate(`/invoices/${row.id}`)} />
            <FormModal open={modalOpen} onOpenChange={setModalOpen} title={editing ? "Edit Invoice" : "New Invoice"}>
                <InvoiceForm invoice={editing} customers={customers} onSubmit={(data) => editing ? updateMutation.mutate({ id: editing.id, data }) : createMutation.mutate(data)} isSubmitting={createMutation.isPending || updateMutation.isPending} />
            </FormModal>
            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Invoice?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}