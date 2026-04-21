import React, { useState } from "react";
import { base44 } from "@/api/base44Client";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import DataTable from "../components/shared/DataTable";
import StatusBadge from "../components/shared/StatusBadge";
import FormModal from "../components/shared/FormModal";
import ProductForm from "../components/products/ProductForm";
import { Badge } from "@/components/ui/badge";
import { Trash2, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export default function Products() {
    const [modalOpen, setModalOpen] = useState(false);
    const [editing, setEditing] = useState(null);
    const [deleteId, setDeleteId] = useState(null);
    const queryClient = useQueryClient();

    const { data: products = [], isLoading } = useQuery({
        queryKey: ["products"],
        queryFn: () => base44.entities.Product.list("-created_date"),
    });

    const createMutation = useMutation({
        mutationFn: (data) => base44.entities.Product.create(data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setModalOpen(false); setEditing(null); },
    });
    const updateMutation = useMutation({
        mutationFn: ({ id, data }) => base44.entities.Product.update(id, data),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setModalOpen(false); setEditing(null); },
    });
    const deleteMutation = useMutation({
        mutationFn: (id) => base44.entities.Product.delete(id),
        onSuccess: () => { queryClient.invalidateQueries({ queryKey: ["products"] }); setDeleteId(null); },
    });

    const columns = [
        { key: "name", label: "Name", render: (row) => <span className="font-medium">{row.name}</span> },
        { key: "category", label: "Category", render: (row) => <Badge variant="outline" className="capitalize">{row.category}</Badge> },
        { key: "price", label: "Price", render: (row) => <span className="font-semibold">${row.price?.toFixed(2)}</span> },
        { key: "tax_rate", label: "Tax", render: (row) => <span>{row.tax_rate || 0}%</span> },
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
            <DataTable title="Products" columns={columns} data={products} isLoading={isLoading} searchField="name" onAdd={() => { setEditing(null); setModalOpen(true); }} addLabel="Add Product" emptyMessage="No products yet." />
            <FormModal open={modalOpen} onOpenChange={setModalOpen} title={editing ? "Edit Product" : "New Product"}>
                <ProductForm product={editing} onSubmit={(data) => editing ? updateMutation.mutate({ id: editing.id, data }) : createMutation.mutate(data)} isSubmitting={createMutation.isPending || updateMutation.isPending} />
            </FormModal>
            <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
                <AlertDialogContent>
                    <AlertDialogHeader><AlertDialogTitle>Delete Product?</AlertDialogTitle><AlertDialogDescription>This action cannot be undone.</AlertDialogDescription></AlertDialogHeader>
                    <AlertDialogFooter><AlertDialogCancel>Cancel</AlertDialogCancel><AlertDialogAction onClick={() => deleteMutation.mutate(deleteId)} className="bg-destructive text-destructive-foreground">Delete</AlertDialogAction></AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}