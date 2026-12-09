"use client";

import * as React from "react";
import Link from "next/link";
import { zodResolver } from "@hookform/resolvers/zod";
import { Edit2, Eye, Plus, Search, Trash2, Users } from "lucide-react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import {
  createCustomerSchema,
  type CreateCustomerInput,
} from "@/lib/validations/customer";

export interface CustomerRow {
  _id: string;
  name: string;
  email: string;
  phone?: string;
  companyName?: string;
  billingAddress?: string;
  notes?: string;
  isArchived: boolean;
  createdAt: string;
}

interface CustomersPageData {
  items: CustomerRow[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

export function CustomersClient({ initialData }: { initialData: CustomersPageData }) {
  const [data, setData] = React.useState<CustomersPageData>(initialData);
  const [q, setQ] = React.useState("");
  const [includeArchived, setIncludeArchived] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [dialogOpen, setDialogOpen] = React.useState(false);
  const [editing, setEditing] = React.useState<CustomerRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<CustomerRow | null>(null);
  const [deleting, setDeleting] = React.useState(false);

  const form = useForm<CreateCustomerInput>({
    resolver: zodResolver(createCustomerSchema) as never,
    defaultValues: {
      name: "",
      email: "",
      phone: "",
      companyName: "",
      billingAddress: "",
      notes: "",
    },
  });

  const fetchCustomers = React.useCallback(
    async (page = 1, search = q, showArchived = includeArchived) => {
      setLoading(true);
      try {
        const qs = new URLSearchParams({
          page: String(page),
          limit: "15",
          includeArchived: String(showArchived),
        });
        if (search.trim()) qs.set("q", search.trim());
        const res = await fetch(`/api/customers?${qs.toString()}`);
        const json = await res.json();
        if (!json.ok) throw new Error(json.error);
        setData(json.data);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to load customers");
      } finally {
        setLoading(false);
      }
    },
    [q, includeArchived],
  );

  const openCreate = () => {
    setEditing(null);
    form.reset({
      name: "",
      email: "",
      phone: "",
      companyName: "",
      billingAddress: "",
      notes: "",
    });
    setDialogOpen(true);
  };

  const openEdit = (customer: CustomerRow) => {
    setEditing(customer);
    form.reset({
      name: customer.name,
      email: customer.email,
      phone: customer.phone ?? "",
      companyName: customer.companyName ?? "",
      billingAddress: customer.billingAddress ?? "",
      notes: customer.notes ?? "",
    });
    setDialogOpen(true);
  };

  const onSubmit = form.handleSubmit(async (values) => {
    try {
      const url = editing ? `/api/customers/${editing._id}` : "/api/customers";
      const method = editing ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(values),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(editing ? "Customer updated" : "Customer created");
      setDialogOpen(false);
      await fetchCustomers(data.page);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save customer");
    }
  });

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/customers/${deleteTarget._id}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(
        json.data.archived
          ? "Customer archived to protect historical financial records"
          : "Customer deleted",
      );
      setDeleteTarget(null);
      await fetchCustomers(data.page);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove customer");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Customers
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Manage customer profiles, billing addresses, and subscription history.
          </p>
        </div>
        <Button onClick={openCreate}>
          <Plus className="h-4 w-4" />
          Add Customer
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchCustomers(1, q, includeArchived);
          }}
          className="flex flex-wrap items-center gap-3"
        >
          <div className="relative min-w-[220px] flex-1">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search by name, email, or company..."
              className="pl-9"
            />
          </div>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-600">
            <input
              type="checkbox"
              checked={includeArchived}
              onChange={(e) => {
                const next = e.target.checked;
                setIncludeArchived(next);
                fetchCustomers(1, q, next);
              }}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600"
            />
            Show archived
          </label>
          <Button type="submit" variant="secondary" disabled={loading}>
            Search
          </Button>
        </form>
      </Card>

      {/* Table */}
      {data.items.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No customers found"
          description="Add your first customer to start creating subscriptions and issuing invoices."
          action={
            <Button onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add Customer
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-5 py-3.5">Customer</th>
                  <th className="px-5 py-3.5">Company</th>
                  <th className="px-5 py-3.5">Phone</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((c) => (
                  <tr key={c._id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/customers/${c._id}`}
                        className="font-medium text-slate-900 hover:text-indigo-600"
                      >
                        {c.name}
                      </Link>
                      <p className="text-xs text-slate-500">{c.email}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {c.companyName || "—"}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {c.phone || "—"}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge status={c.isArchived ? "archived" : "active"} />
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex justify-end gap-1">
                        <Link
                          href={`/customers/${c._id}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900"
                          title="View profile"
                        >
                          <Eye className="h-4 w-4" />
                        </Link>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => openEdit(c)}
                          title="Edit customer"
                        >
                          <Edit2 className="h-4 w-4" />
                        </Button>
                        {!c.isArchived && (
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                            onClick={() => setDeleteTarget(c)}
                            title="Delete or archive"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-xs text-slate-500">
            <span>
              Page {data.page} of {data.totalPages} ({data.total} total)
            </span>
            <div className="flex gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={data.page <= 1 || loading}
                onClick={() => fetchCustomers(data.page - 1)}
              >
                Previous
              </Button>
              <Button
                variant="secondary"
                size="sm"
                disabled={data.page >= data.totalPages || loading}
                onClick={() => fetchCustomers(data.page + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        </Card>
      )}

      {/* Create / Edit Dialog */}
      <Dialog
        open={dialogOpen}
        onClose={() => setDialogOpen(false)}
        title={editing ? "Edit Customer" : "New Customer"}
        description="Enter customer contact and billing details."
      >
        <form onSubmit={onSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Full Name *
              </label>
              <Input {...form.register("name")} placeholder="Aarav Sharma" />
              {form.formState.errors.name && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.name.message}
                </p>
              )}
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Email Address *
              </label>
              <Input
                type="email"
                {...form.register("email")}
                placeholder="aarav@company.in"
              />
              {form.formState.errors.email && (
                <p className="mt-1 text-xs text-rose-600">
                  {form.formState.errors.email.message}
                </p>
              )}
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Phone
              </label>
              <Input {...form.register("phone")} placeholder="+91 98201 44510" />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Company Name
              </label>
              <Input {...form.register("companyName")} placeholder="NovaTech Labs" />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Billing Address
            </label>
            <Input
              {...form.register("billingAddress")}
              placeholder="402 Indiranagar, Bengaluru 560038"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Notes
            </label>
            <Textarea
              {...form.register("notes")}
              placeholder="Optional internal billing notes..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="secondary"
              onClick={() => setDialogOpen(false)}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting
                ? "Saving..."
                : editing
                  ? "Save Changes"
                  : "Create Customer"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Remove Customer"
        description={
          deleteTarget
            ? `If ${deleteTarget.name} has existing invoices or subscriptions, they will be safely archived instead of deleted.`
            : ""
        }
        confirmLabel="Confirm"
        destructive
        loading={deleting}
      />
    </div>
  );
}
