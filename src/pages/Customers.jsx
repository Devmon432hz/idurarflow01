import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DataTable from "../components/shared/DataTable";
import StatusBadge from "../components/shared/StatusBadge";
import FormModal from "../components/shared/FormModal";
import CustomerForm from "../components/customers/CustomerForm";
import { Badge } from "@/components/ui/badge";
import { Building2, User, Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from "@/components/ui/alert-dialog";

export default function Customers() {
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const queryClient = useQueryClient();
    const navigate = useNavigate();

    const { data: customers = [], isLoading } = useQuery({
        queryKey: ["customers"],
        queryFn: () => base44.entities.Customer.list("-created_date"),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Customer.create(data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["customers"] }); setModalOpen(false); setEditing(null); },
    });

    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Customer.update(id, data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["customers"] }); setModalOpen(false); setEditing(null); },
    });

    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.Customer.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["customers"] }); setDeleteId(null); },
    });

    const columns = [
        {
            key: "name",
            label: "Name",
            render: (row) => (
                <div className="flex items-center gap-2">
                    {row.type === "company" ? <Building2 className="w-4 h-4 text-muted-foreground" /> : <User className="w-4 h-4 text-muted-foreground" />}
                    <span className="font-medium">{row.name}</span>
                </div>
            ),
        },
        { key: "type", label: "Type", render: (row) => <Badge variant="outline" className="capitalize">{row.type}</Badge> },
        { key: "email", label: "Email" },
        { key: "phone", label: "Phone" },
        { key: "country", label: "Country" },
        { key: "status", label: "Status", render: (row) => <StatusBadge status={row.status} /> },
        {
            key: "actions",
            label: "",
            render: (row) => (
                <div className="flex items-center gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={(e) => { e.stopPropagation(); setEditing(row); setModalOpen(true); }}>
                        <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-destructive" onClick={(e) => { e.stopPropagation(); setDeleteId(row.id); }}>
                        <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                </div>
            ),
        },
    ];

    return (
        <div>
            <DataTable
                title="Customers"
                columns={columns}
                data={customers}
                isLoading={isLoading}
                searchField="name"
                onAdd={() => { setEditing(null); setModalOpen(true); }}
                addLabel="Add Customer"
                emptyMessage="No customers yet. Add your first customer!"
                onRowClick={(row) => navigate(`/customers/${row.id}`)}
            />

            <FormModal open={modalOpen} onOpenChange={setModalOpen} title={editing ? "Edit Customer" : "New Customer"}>
                <CustomerForm
                    customer={editing}
                    onSubmit={(data) => editing ? updateMutation.mutate({ id: editing.id, data }) : createMutation.mutate(data)}
                    isSubmitting={createMutation.isPending || updateMutation.isPending}
                />
            </FormModal>

            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Delete Customer?</AlertDialogTitle>
                        <AlertDialogDescription>This action cannot be undone.</AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}