import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DataTable from "../components/shared/DataTable";
import StatusBadge from "../components/shared/StatusBadge";
import FormModal from "../components/shared/FormModal";
import PersonForm from "../components/people/PersonForm";
import { Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export default function People() {
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const queryClient = useQueryClient();

    const { data: people = [], isLoading } = useQuery({
        queryKey: ["people"],
        queryFn: () => base44.entities.Person.list("-created_date"),
    });
    const { data: customers = [] } = useQuery({
        queryKey: ["customers"],
        queryFn: () => base44.entities.Customer.list(),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Person.create(data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["people"] }); setModalOpen(false); setEditing(null); },
    });
    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Person.update(id, data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["people"] }); setModalOpen(false); setEditing(null); },
    });
    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.Person.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["people"] }); setDeleteId(null); },
    });

    const columns = [
        { key: "first_name", label: "Name", render: (row) => <span className="font-medium">{row.first_name} {row.last_name}</span> },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "company", label: "Company" },
        { key: "position", label: "Position" },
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
            <DataTable title="People" columns={columns} data={people} isLoading={isLoading} searchField="first_name" onAdd={() => { setEditing(null); setModalOpen(true); }} addLabel="Add Person" emptyMessage="No people yet." />
            <FormModal open={modalOpen} onOpenChange={setModalOpen} title={editing ? "Edit Person" : "New Person"}>
                <PersonForm person={editing} customers={customers} onSubmit={(data) => editing ? updateMutation.mutate({ id: editing.id, data }) : createMutation.mutate(data)} isSubmitting={createMutation.isPending || updateMutation.isPending} />
            </FormModal>
            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Person?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}