"use client";

import * as React from "react";
import { Edit2, Package, Plus, Power, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { StatusBadge } from "@/components/shared/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { parseRupees } from "@/lib/domain/money";
import { formatPaise } from "@/lib/formatters/money";

export interface PricingPlanRow {
  _id: string;
  productId: string;
  name: string;
  pricePaise: number;
  billingInterval: "monthly" | "yearly" | "one_time";
  currency: "INR";
  status: "active" | "inactive";
}

export interface ProductRow {
  _id: string;
  name: string;
  description: string;
  category: string;
  status: "active" | "inactive" | "archived";
  pricingPlans: PricingPlanRow[];
}

export function ProductsClient({ initialProducts }: { initialProducts: ProductRow[] }) {
  const [products, setProducts] = React.useState<ProductRow[]>(initialProducts);
  const [statusFilter, setStatusFilter] = React.useState<"all" | "active" | "inactive">("all");
  const [productDialogOpen, setProductDialogOpen] = React.useState(false);
  const [editingProduct, setEditingProduct] = React.useState<ProductRow | null>(null);
  const [planDialogProduct, setPlanDialogProduct] = React.useState<ProductRow | null>(null);
  const [deleteTarget, setDeleteTarget] = React.useState<ProductRow | null>(null);
  const [saving, setSaving] = React.useState(false);

  // Product form state
  const [prodName, setProdName] = React.useState("");
  const [prodCategory, setProdCategory] = React.useState("");
  const [prodDescription, setProdDescription] = React.useState("");
  const [prodStatus, setProdStatus] = React.useState<"active" | "inactive">("active");

  // Plan form state
  const [planName, setPlanName] = React.useState("");
  const [planPriceRupees, setPlanPriceRupees] = React.useState("");
  const [planInterval, setPlanInterval] = React.useState<"monthly" | "yearly" | "one_time">("monthly");
  const [planStatus, setPlanStatus] = React.useState<"active" | "inactive">("active");

  const reload = React.useCallback(async () => {
    const res = await fetch("/api/products?status=all");
    const json = await res.json();
    if (json.ok) setProducts(json.data);
  }, []);

  const openCreateProduct = () => {
    setEditingProduct(null);
    setProdName("");
    setProdCategory("SaaS Platform");
    setProdDescription("");
    setProdStatus("active");
    setProductDialogOpen(true);
  };

  const openEditProduct = (p: ProductRow) => {
    setEditingProduct(p);
    setProdName(p.name);
    setProdCategory(p.category);
    setProdDescription(p.description);
    setProdStatus(p.status === "inactive" ? "inactive" : "active");
    setProductDialogOpen(true);
  };

  const saveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const url = editingProduct ? `/api/products/${editingProduct._id}` : "/api/products";
      const method = editingProduct ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: prodName,
          category: prodCategory,
          description: prodDescription,
          status: prodStatus,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(editingProduct ? "Product updated" : "Product created");
      setProductDialogOpen(false);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not save product");
    } finally {
      setSaving(false);
    }
  };

  const toggleProductStatus = async (p: ProductRow) => {
    const nextStatus = p.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/products/${p._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Product marked ${nextStatus}`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update status");
    }
  };

  const handleDeleteProduct = async () => {
    if (!deleteTarget) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/products/${deleteTarget._id}`, { method: "DELETE" });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(
        json.data.archived
          ? "Product archived (linked to existing subscriptions)"
          : "Product deleted",
      );
      setDeleteTarget(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to remove product");
    } finally {
      setSaving(false);
    }
  };

  const savePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planDialogProduct) return;
    setSaving(true);
    try {
      const pricePaise = parseRupees(planPriceRupees);
      const res = await fetch("/api/pricing-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          productId: planDialogProduct._id,
          name: planName,
          pricePaise,
          billingInterval: planInterval,
          currency: "INR",
          status: planStatus,
        }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success("Pricing plan added");
      setPlanDialogProduct(null);
      setPlanName("");
      setPlanPriceRupees("");
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not create pricing plan");
    } finally {
      setSaving(false);
    }
  };

  const togglePlanStatus = async (plan: PricingPlanRow) => {
    const nextStatus = plan.status === "active" ? "inactive" : "active";
    try {
      const res = await fetch(`/api/pricing-plans/${plan._id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!json.ok) throw new Error(json.error);
      toast.success(`Plan ${nextStatus}`);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not update plan");
    }
  };

  const visibleProducts = products.filter((p) =>
    statusFilter === "all" ? p.status !== "archived" : p.status === statusFilter,
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Products & Pricing Plans
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Configure SaaS products and monthly, yearly, or one-time INR pricing tiers.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as "all" | "active" | "inactive")}
            className="w-36"
            aria-label="Filter products by status"
          >
            <option value="all">All Active/Paused</option>
            <option value="active">Active Only</option>
            <option value="inactive">Inactive Only</option>
          </Select>
          <Button onClick={openCreateProduct}>
            <Plus className="h-4 w-4" />
            New Product
          </Button>
        </div>
      </div>

      {visibleProducts.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products configured"
          description="Create a product and attach monthly, yearly, or one-time pricing plans."
          action={
            <Button onClick={openCreateProduct}>
              <Plus className="h-4 w-4" />
              New Product
            </Button>
          }
        />
      ) : (
        <div className="grid gap-6 md:grid-cols-2">
          {visibleProducts.map((product) => (
            <Card key={product._id} className="flex flex-col justify-between">
              <CardHeader className="border-b border-slate-100">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <CardTitle className="text-base">{product.name}</CardTitle>
                      <StatusBadge status={product.status} />
                    </div>
                    <CardDescription className="mt-1">
                      {product.category}
                      {product.description ? ` · ${product.description}` : ""}
                    </CardDescription>
                  </div>
                  <div className="flex items-center gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => openEditProduct(product)}
                      title="Edit product"
                    >
                      <Edit2 className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => toggleProductStatus(product)}
                      title={product.status === "active" ? "Disable product" : "Enable product"}
                    >
                      <Power className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-rose-600 hover:bg-rose-50"
                      onClick={() => setDeleteTarget(product)}
                      title="Delete or archive product"
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="flex-1 space-y-3 pt-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Pricing Plans ({product.pricingPlans.length})
                  </span>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setPlanDialogProduct(product);
                      setPlanName("");
                      setPlanPriceRupees("");
                      setPlanInterval("monthly");
                      setPlanStatus("active");
                    }}
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Plan
                  </Button>
                </div>

                {product.pricingPlans.length === 0 ? (
                  <p className="rounded-lg bg-slate-50 p-3 text-center text-xs text-slate-400">
                    No pricing plans yet.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {product.pricingPlans.map((plan) => (
                      <div
                        key={plan._id}
                        className="flex items-center justify-between rounded-lg border border-slate-100 bg-slate-50/70 px-3 py-2.5"
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-medium text-slate-900">
                              {plan.name}
                            </span>
                            <StatusBadge status={plan.status} />
                          </div>
                          <p className="text-xs text-slate-500 capitalize">
                            {plan.billingInterval.replace("_", "-")} · {plan.currency}
                          </p>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="text-sm font-semibold text-slate-900 tabular-nums">
                            {formatPaise(plan.pricePaise)}
                          </span>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => togglePlanStatus(plan)}
                          >
                            {plan.status === "active" ? "Disable" : "Enable"}
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Product Modal */}
      <Dialog
        open={productDialogOpen}
        onClose={() => setProductDialogOpen(false)}
        title={editingProduct ? "Edit Product" : "New Product"}
      >
        <form onSubmit={saveProduct} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Product Name *
            </label>
            <Input
              value={prodName}
              onChange={(e) => setProdName(e.target.value)}
              required
              placeholder="BillingFlow Core"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Category *
              </label>
              <Input
                value={prodCategory}
                onChange={(e) => setProdCategory(e.target.value)}
                required
                placeholder="SaaS Platform"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Status
              </label>
              <Select
                value={prodStatus}
                onChange={(e) => setProdStatus(e.target.value as "active" | "inactive")}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Description
            </label>
            <Textarea
              value={prodDescription}
              onChange={(e) => setProdDescription(e.target.value)}
              placeholder="Describe what is included in this product..."
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setProductDialogOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Saving..." : "Save Product"}
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Pricing Plan Modal */}
      <Dialog
        open={Boolean(planDialogProduct)}
        onClose={() => setPlanDialogProduct(null)}
        title={`Add Pricing Plan — ${planDialogProduct?.name ?? ""}`}
      >
        <form onSubmit={savePlan} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Plan Name *
            </label>
            <Input
              value={planName}
              onChange={(e) => setPlanName(e.target.value)}
              required
              placeholder="Growth Monthly"
            />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Price (INR ₹) *
              </label>
              <Input
                value={planPriceRupees}
                onChange={(e) => setPlanPriceRupees(e.target.value)}
                required
                placeholder="4999.00"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-700">
                Billing Interval *
              </label>
              <Select
                value={planInterval}
                onChange={(e) =>
                  setPlanInterval(e.target.value as "monthly" | "yearly" | "one_time")
                }
              >
                <option value="monthly">Monthly</option>
                <option value="yearly">Yearly</option>
                <option value="one_time">One-Time</option>
              </Select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700">
              Status
            </label>
            <Select
              value={planStatus}
              onChange={(e) => setPlanStatus(e.target.value as "active" | "inactive")}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </Select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setPlanDialogProduct(null)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving ? "Adding..." : "Add Pricing Plan"}
            </Button>
          </div>
        </form>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteProduct}
        title="Remove Product"
        description={
          deleteTarget
            ? `If ${deleteTarget.name} is linked to existing subscriptions, it will be archived safely.`
            : ""
        }
        confirmLabel="Confirm"
        destructive
        loading={saving}
      />
    </div>
  );
}
