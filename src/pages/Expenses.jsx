import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DataTable from "../components/shared/DataTable";
import StatusBadge from "../components/shared/StatusBadge";
import FormModal from "../components/shared/FormModal";
import ExpenseForm from "../components/expenses/ExpenseForm";
import { Badge } from "@/components/ui/badge";
import { format } from "date-fns";
import { Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";
import { useCurrency } from "@/lib/CurrencyContext";

export default function Expenses() {
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const queryClient = useQueryClient();
    const { fmt } = useCurrency();

    const { data: expenses = [], isLoading } = useQuery({
        queryKey: ["expenses"],
        queryFn: () => base44.entities.Expense.list("-created_date"),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Expense.create(data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["expenses"] }); setModalOpen(false); setEditing(null); },
    });
    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Expense.update(id, data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["expenses"] }); setModalOpen(false); setEditing(null); },
    });
    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.Expense.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["expenses"] }); setDeleteId(null); },
    });

    const columns = [
        { key: "name", label: "Name", render: (row) => <span className="font-medium">{row.name}</span> },
        { key: "category", label: "Category", render: (row) => <Badge variant="outline" className="capitalize">{row.category}</Badge> },
        { key: "amount", label: "Amount", render: (row) => <span className="font-semibold text-red-600">{fmt(row.amount || 0)}</span> },
        { key: "date", label: "Date", render: (row) => row.date ? format(new Date(row.date), "MMM dd, yyyy") : "-" },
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
            <DataTable title="Expenses" columns={columns} data={expenses} isLoading={isLoading} searchField="name" onAdd={() => { setEditing(null); setModalOpen(true); }} addLabel="Add Expense" emptyMessage="No expenses yet." />
            <FormModal open={modalOpen} onOpenChange={setModalOpen} title={editing ? "Edit Expense" : "New Expense"}>
                <ExpenseForm expense={editing} onSubmit={(data) => editing ? updateMutation.mutate({ id: editing.id, data }) : createMutation.mutate(data)} isSubmitting={createMutation.isPending || updateMutation.isPending} />
            </FormModal>
            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Expense?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}