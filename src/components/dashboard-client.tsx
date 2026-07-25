"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";

type Summary = {
  totalProducts: number;
  totalStockValue: number;
  lowStockCount: number;
  categoryCount: number;
  categoryDistribution: Array<{ categoryName: string; quantity: number; value: number }>;
};

type Category = {
  id: number;
  name: string;
  createdAt: string;
};

type Product = {
  id: number;
  name: string;
  sku: string;
  categoryId: number;
  categoryName: string;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  lowStock: boolean;
  createdAt: string;
  updatedAt: string;
};

type Movement = {
  id: number;
  productId: number;
  productName: string;
  sku: string;
  categoryName: string;
  userName: string | null;
  type: "in" | "out";
  quantity: number;
  reason: string;
  createdAt: string;
};

type AuditLog = {
  id: number;
  action: string;
  entityType: string;
  entityId: number | null;
  entityName: string | null;
  details: string;
  userName: string | null;
  createdAt: string;
};

type StockFormState = {
  productId: string;
  type: "in" | "out";
  quantity: string;
  reason: string;
};

type DashboardClientProps = {
  initialSummary: Summary;
  initialCategories?: Category[];
  initialProducts?: Product[];
  initialMovements?: Movement[];
  initialAuditLogs?: AuditLog[];
  currentUserLabel: string;
};

const navItems = [
  { id: "overview", label: "Overview" },
  { id: "products", label: "Products" },
  { id: "movement-history", label: "Movement history" },
  { id: "categories", label: "Categories" },
] as const;

const emptyProductForm = {
  name: "",
  sku: "",
  categoryId: "",
  price: "",
  quantity: "",
  lowStockThreshold: "",
};

const emptyCategoryForm = { name: "" };

export function DashboardClient({
  initialSummary,
  initialCategories = [],
  initialProducts = [],
  initialMovements = [],
  initialAuditLogs = [],
  currentUserLabel,
}: DashboardClientProps) {
  const [summary, setSummary] = useState(initialSummary);
  const [categories, setCategories] = useState(initialCategories);
  const [products, setProducts] = useState(initialProducts);
  const [movements, setMovements] = useState(initialMovements);
  const [auditLogs, setAuditLogs] = useState(initialAuditLogs);
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [productForm, setProductForm] = useState(emptyProductForm);
  const [categoryForm, setCategoryForm] = useState(emptyCategoryForm);
  const [stockForm, setStockForm] = useState<StockFormState>({ productId: "", type: "in", quantity: "", reason: "" });
  const [editingProductId, setEditingProductId] = useState<number | null>(null);
  const [lastStockType, setLastStockType] = useState<"in" | "out">("in");
  const [lastStockReason, setLastStockReason] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const stockPanelRef = useRef<HTMLDivElement | null>(null);
  const [activeSection, setActiveSection] = useState("overview");

  useEffect(() => {
    const timer = window.setInterval(() => {
      refreshDashboard();
    }, 15000);
    return () => window.clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const sections = navItems
      .map(({ id }) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);

    if (sections.length === 0) {
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        const visibleEntry = entries
          .filter((entry) => entry.isIntersecting)
          .sort((left, right) => right.intersectionRatio - left.intersectionRatio)[0];

        if (visibleEntry?.target.id) {
          setActiveSection(visibleEntry.target.id);
        }
      },
      {
        rootMargin: "-18% 0px -72% 0px",
        threshold: [0.2, 0.35, 0.5, 0.65],
      },
    );

    sections.forEach((section) => observer.observe(section));

    return () => observer.disconnect();
  }, []);

  const lowStockProducts = useMemo(() => products.filter((product) => product.lowStock), [products]);

  async function refreshDashboard() {
    const [summaryResponse, productsResponse, movementsResponse, categoriesResponse] = await Promise.all([
      fetch("/api/dashboard/summary"),
      fetch(`/api/products?search=${encodeURIComponent(search)}&categoryId=${categoryFilter}&status=${statusFilter}`),
      fetch("/api/movements?limit=12"),
      fetch("/api/categories"),
    ]);

    if (summaryResponse.ok) {
      setSummary((await summaryResponse.json()).summary);
    }

    if (productsResponse.ok) {
      setProducts((await productsResponse.json()).products);
    }

    if (movementsResponse.ok) {
      setMovements((await movementsResponse.json()).movements);
    }

    if (categoriesResponse.ok) {
      setCategories((await categoriesResponse.json()).categories);
    }

    const auditResponse = await fetch("/api/audit-logs?limit=12");
    if (auditResponse.ok) {
      const payload = await auditResponse.json();
      setAuditLogs(Array.isArray(payload.auditLogs) ? payload.auditLogs : []);
    }
  }

  async function submitJson(url: string, method: string, body: unknown) {
    const response = await fetch(url, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    const result = (await response.json().catch(() => null)) as { error?: string; product?: Product; category?: Category } | null;
    if (!response.ok) {
      throw new Error(result?.error ?? "Request failed");
    }

    return result;
  }

  async function runAction(action: () => Promise<void>, successMessage: string) {
    setError(null);

    try {
      await action();
      setMessage(successMessage);
    } catch (error) {
      setMessage(null);
      setError(error instanceof Error ? error.message : "Request failed");
    }
  }

  async function handleProductSubmit() {
    await runAction(async () => {
      const payload = {
        ...productForm,
        categoryId: Number(productForm.categoryId),
        price: Number(productForm.price),
        quantity: Number(productForm.quantity),
        lowStockThreshold: Number(productForm.lowStockThreshold),
      };

      const isEdit = editingProductId !== null;
      await submitJson(isEdit ? `/api/products/${editingProductId}` : "/api/products", isEdit ? "PUT" : "POST", payload);
      setProductForm(emptyProductForm);
      setEditingProductId(null);
      await refreshDashboard();
    }, editingProductId !== null ? "Product updated" : "Product created");
  }

  async function handleCategorySubmit() {
    await runAction(async () => {
      await submitJson("/api/categories", "POST", categoryForm);
      setCategoryForm(emptyCategoryForm);
      await refreshDashboard();
    }, "Category created");
  }

  async function handleStockSubmit() {
    await runAction(async () => {
      const submittedType = stockForm.type;
      const submittedReason = stockForm.reason;
      setLastStockType(submittedType);
      setLastStockReason(submittedReason);
      await submitJson(`/api/products/${stockForm.productId}/stock`, "POST", {
        type: submittedType,
        quantity: Number(stockForm.quantity),
        reason: submittedReason,
      });
      setStockForm({ productId: "", type: submittedType, quantity: "", reason: submittedReason });
      await refreshDashboard();
    }, "Stock updated");
  }

  function prepareStockAdjustment(product: Product) {
    setStockForm((currentForm) => ({
      ...currentForm,
      productId: String(product.id),
      type: currentForm.type || lastStockType || "in",
      reason: currentForm.reason || lastStockReason,
    }));

    stockPanelRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function deleteProduct(id: number) {
    await runAction(async () => {
      await submitJson(`/api/products/${id}`, "DELETE", {});
      await refreshDashboard();
    }, "Product deleted");
  }

  async function deleteCategory(id: number) {
    await runAction(async () => {
      await submitJson(`/api/categories/${id}`, "DELETE", {});
      await refreshDashboard();
    }, "Category deleted");
  }

  async function editCategory(category: Category) {
    const nextName = window.prompt("Rename category", category.name)?.trim();
    if (!nextName || nextName === category.name) {
      return;
    }

    await runAction(async () => {
      await submitJson(`/api/categories/${category.id}`, "PUT", { name: nextName });
      await refreshDashboard();
    }, "Category updated");
  }

  async function logout() {
    await fetch("/api/auth/logout", { method: "POST" });
    window.location.href = "/";
  }

  async function editProduct(product: Product) {
    setEditingProductId(product.id);
    setProductForm({
      name: product.name,
      sku: product.sku,
      categoryId: String(product.categoryId),
      price: String(product.price),
      quantity: String(product.quantity),
      lowStockThreshold: String(product.lowStockThreshold),
    });
  }

  useEffect(() => {
    startTransition(() => {
      void refreshDashboard();
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, categoryFilter, statusFilter]);

  return (
    <main className="min-h-screen bg-[radial-gradient(circle_at_top_left,_rgba(255,193,77,0.12),_transparent_26%),radial-gradient(circle_at_bottom_right,_rgba(79,70,229,0.16),_transparent_28%),linear-gradient(180deg,#07101f_0%,#0b1324_100%)] px-4 py-6 text-slate-50 sm:px-6 lg:px-8">
      <div className="mx-auto flex max-w-7xl flex-col gap-6">
        <header className="rounded-[2rem] border border-white/10 bg-white/5 p-5 shadow-2xl shadow-black/25 backdrop-blur-xl">
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <p className="text-xs font-semibold uppercase tracking-[0.3em] text-amber-200/80">Inventory dashboard</p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight text-white sm:text-4xl">Operational control for stock and categories</h1>
                <p className="mt-2 text-sm text-slate-300">Signed in as {currentUserLabel}</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <a className="rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm font-medium transition hover:-translate-y-0.5 hover:bg-white/10" href="/api/export">
                  Export CSV
                </a>
                <button onClick={logout} className="rounded-2xl bg-amber-300 px-4 py-3 text-sm font-semibold text-slate-950 transition hover:-translate-y-0.5 hover:bg-amber-200">
                  Logout
                </button>
              </div>
            </div>

            <nav className="rounded-[1.5rem] border border-white/10 bg-slate-950/35 p-3 shadow-inner shadow-black/10">
              <div className="flex flex-wrap gap-2">
                {navItems.map((item) => {
                  const isActive = activeSection === item.id;

                  return (
                    <a
                      key={item.id}
                      href={`#${item.id}`}
                      aria-current={isActive ? "page" : undefined}
                      onClick={() => setActiveSection(item.id)}
                      className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                        isActive
                          ? "bg-amber-300 text-slate-950 shadow-lg shadow-amber-400/20"
                          : "border border-white/10 bg-white/5 text-slate-200 hover:bg-white/10 hover:text-white"
                      }`}
                    >
                      {item.label}
                    </a>
                  );
                })}
              </div>
            </nav>

            <div className="flex flex-col gap-3 rounded-[1.5rem] border border-white/10 bg-slate-950/35 p-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.24em] text-slate-400">Categories in header</p>
                <p className="mt-1 text-sm text-slate-300">Rename or remove categories without leaving the dashboard header.</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {categories.map((category) => (
                  <div key={category.id} className="flex items-center gap-2 rounded-full border border-white/10 bg-white/5 px-3 py-2 text-sm text-slate-100">
                    <span>{category.name}</span>
                    <button
                      type="button"
                      onClick={() => editCategory(category)}
                      className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] text-slate-300 hover:bg-white/10 hover:text-white"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteCategory(category.id)}
                      className="rounded-full border border-rose-400/20 px-2 py-0.5 text-[11px] text-rose-200 hover:bg-rose-500/10 hover:text-rose-100"
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </header>

        <section id="overview" className="scroll-mt-28 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          <SummaryCard label="Total Products" value={summary.totalProducts} accent="amber" />
          <SummaryCard label="Total Stock Value" value={`$${summary.totalStockValue.toFixed(2)}`} accent="cyan" />
          <SummaryCard label="Low Stock" value={summary.lowStockCount} accent="rose" />
          <SummaryCard label="Categories" value={summary.categoryCount} accent="emerald" />
        </section>

        <section className="grid gap-6 xl:grid-cols-[0.9fr_1.1fr]">
          <Panel title="In-app alerts">
            {lowStockProducts.length > 0 ? (
              <div className="space-y-3">
                <p className="rounded-2xl border border-rose-400/20 bg-rose-500/10 px-4 py-3 text-sm text-rose-100">
                  {lowStockProducts.length} products are below threshold right now.
                </p>
                {lowStockProducts.map((product) => (
                  <div key={product.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-white">{product.name}</span>
                      <span className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-100">
                        Threshold {product.lowStockThreshold}
                      </span>
                    </div>
                    <p className="mt-2 text-slate-300">
                      Quantity {product.quantity} of SKU {product.sku} is at or below the low stock limit.
                    </p>
                  </div>
                ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-emerald-400/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100">
                No stock alerts right now. Everything is above threshold.
              </p>
            )}
          </Panel>

          <Panel title="Audit log">
            <div className="space-y-3">
              {auditLogs.map((entry) => (
                <div key={entry.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                  <div className="flex items-center justify-between gap-3">
                    <span className="font-medium text-white">
                      {entry.action.toUpperCase()} · {entry.entityType}
                    </span>
                    <span className="text-xs text-slate-400">{entry.createdAt}</span>
                  </div>
                  <p className="mt-2 text-slate-300">{entry.details}</p>
                  <p className="mt-1 text-xs text-slate-400">
                    {entry.entityName ?? "Unknown"} {entry.userName ? `· by ${entry.userName}` : ""}
                  </p>
                </div>
              ))}
            </div>
          </Panel>
        </section>

        <section className="grid gap-6 xl:grid-cols-[1.2fr_0.8fr]">
          <div id="products" className="scroll-mt-28 rounded-[2rem] border border-white/10 bg-slate-950/55 p-5 shadow-xl shadow-black/20 backdrop-blur-xl">
            <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <h2 className="text-xl font-semibold text-white">Products</h2>
                <p className="text-sm text-slate-300">Edit inventory, inspect low stock items, and manage product records.</p>
              </div>
              <div className="flex flex-wrap gap-3">
                <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search by name or SKU" className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-amber-300/60" />
                <select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-amber-300/60">
                  <option value="all">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>{category.name}</option>
                  ))}
                </select>
                <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="rounded-2xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm outline-none focus:border-amber-300/60">
                  <option value="all">All stock</option>
                  <option value="in-stock">In stock</option>
                  <option value="low-stock">Low stock</option>
                  <option value="out-of-stock">Out of stock</option>
                </select>
              </div>
            </div>

            <div className="mt-5 overflow-hidden rounded-[1.5rem] border border-white/10">
              <table className="w-full text-left text-sm">
                <thead className="bg-white/5 text-slate-300">
                  <tr>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product) => (
                    <tr key={product.id} className="border-t border-white/8 bg-slate-950/20">
                      <td className="px-4 py-4">
                        <div className="font-medium text-white">{product.name}</div>
                        <div className="text-xs text-slate-400">SKU {product.sku} · ${product.price.toFixed(2)}</div>
                      </td>
                      <td className="px-4 py-4 text-slate-200">{product.categoryName}</td>
                      <td className="px-4 py-4 text-slate-200">{product.quantity}</td>
                      <td className="px-4 py-4">
                        <StatusBadge product={product} />
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-2">
                          <button onClick={() => editProduct(product)} className="rounded-xl border border-white/10 px-3 py-1.5 text-xs hover:bg-white/10">Edit</button>
                          <button onClick={() => deleteProduct(product.id)} className="rounded-xl border border-red-400/20 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/10">Delete</button>
                          <button onClick={() => prepareStockAdjustment(product)} className="rounded-xl border border-amber-300/20 px-3 py-1.5 text-xs text-amber-100 hover:bg-amber-500/10">Stock</button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {lowStockProducts.length > 0 ? (
              <div className="mt-4 rounded-2xl border border-rose-400/20 bg-rose-500/10 p-4 text-sm text-rose-100">
                Low stock alert: {lowStockProducts.map((product) => product.name).join(", ")}
              </div>
            ) : null}
          </div>

          <div className="space-y-6">
            <Panel title={editingProductId ? "Edit product" : "Add product"}>
              <div className="grid gap-3">
                <Field label="Name" value={productForm.name} onChange={(value) => setProductForm({ ...productForm, name: value })} />
                <Field label="SKU" value={productForm.sku} onChange={(value) => setProductForm({ ...productForm, sku: value })} />
                <Field label="Category" value={productForm.categoryId} onChange={(value) => setProductForm({ ...productForm, categoryId: value })} asSelect options={categories.map((category) => ({ label: category.name, value: String(category.id) }))} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Price" value={productForm.price} onChange={(value) => setProductForm({ ...productForm, price: value })} type="number" step="0.01" />
                  <Field label="Quantity" value={productForm.quantity} onChange={(value) => setProductForm({ ...productForm, quantity: value })} type="number" />
                </div>
                <Field label="Low stock threshold" value={productForm.lowStockThreshold} onChange={(value) => setProductForm({ ...productForm, lowStockThreshold: value })} type="number" />
                <button disabled={isPending} onClick={handleProductSubmit} className="rounded-2xl bg-amber-300 px-4 py-3 font-semibold text-slate-950 hover:bg-amber-200 disabled:opacity-70">
                  {editingProductId ? "Save changes" : "Create product"}
                </button>
              </div>
            </Panel>

            <div ref={stockPanelRef}>
              <Panel title="Adjust stock">
              <div className="grid gap-3">
                <Field label="Adjustment Product" value={stockForm.productId} onChange={(value) => setStockForm({ ...stockForm, productId: value })} asSelect options={products.map((product) => ({ label: `${product.name} (${product.sku})`, value: String(product.id) }))} />
                <div className="grid grid-cols-2 gap-3">
                  <Field label="Adjustment Type" value={stockForm.type} onChange={(value) => setStockForm({ ...stockForm, type: value as "in" | "out" })} asSelect options={[{ label: "Stock In", value: "in" }, { label: "Stock Out", value: "out" }]} />
                  <Field label="Stock Quantity" value={stockForm.quantity} onChange={(value) => setStockForm({ ...stockForm, quantity: value })} type="number" />
                </div>
                <Field label="Stock Reason" value={stockForm.reason} onChange={(value) => setStockForm({ ...stockForm, reason: value })} />
                <button onClick={handleStockSubmit} className="rounded-2xl border border-cyan-300/20 bg-cyan-400/10 px-4 py-3 font-semibold text-cyan-100 hover:bg-cyan-400/20">
                  Update stock
                </button>
              </div>
              </Panel>
            </div>

            <Panel title="Add category" id="categories">
              <div className="grid gap-3">
                <Field label="Category name" value={categoryForm.name} onChange={(value) => setCategoryForm({ name: value })} />
                <button onClick={handleCategorySubmit} className="rounded-2xl border border-emerald-300/20 bg-emerald-400/10 px-4 py-3 font-semibold text-emerald-100 hover:bg-emerald-400/20">
                  Create category
                </button>
                <div className="space-y-2 pt-2">
                  {categories.map((category) => (
                    <div key={category.id} className="flex items-center justify-between rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm">
                      <span>{category.name}</span>
                      <div className="flex gap-2">
                        <button onClick={() => editCategory(category)} className="text-xs text-cyan-200 hover:text-cyan-100">Edit</button>
                        <button onClick={() => deleteCategory(category.id)} className="text-xs text-rose-200 hover:text-rose-100">Delete</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </Panel>

            <Panel title="Movement history" id="movement-history">
              <div className="space-y-3">
                {movements.map((movement) => (
                  <div key={movement.id} className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-medium text-white">{movement.productName}</span>
                      <span className={movement.type === "in" ? "text-emerald-200" : "text-rose-200"}>{movement.type.toUpperCase()} {movement.quantity}</span>
                    </div>
                    <p className="mt-2 text-slate-300">{movement.reason}</p>
                    <p className="mt-1 text-xs text-slate-400">{movement.categoryName} · {movement.createdAt}</p>
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </section>

        {message ? <Toast tone="success">{message}</Toast> : null}
        {error ? <Toast tone="error">{error}</Toast> : null}
      </div>
    </main>
  );
}

function SummaryCard({ label, value, accent }: { label: string; value: string | number; accent: "amber" | "cyan" | "rose" | "emerald" }) {
  const accentStyles = {
    amber: "from-amber-300/25 to-amber-500/10 text-amber-50",
    cyan: "from-cyan-300/25 to-cyan-500/10 text-cyan-50",
    rose: "from-rose-300/25 to-rose-500/10 text-rose-50",
    emerald: "from-emerald-300/25 to-emerald-500/10 text-emerald-50",
  }[accent];

  return (
    <div className={`rounded-[1.75rem] border border-white/10 bg-gradient-to-br ${accentStyles} p-5 shadow-lg shadow-black/20`}>
      <p className="text-sm text-slate-200">{label}</p>
      <p className="mt-3 text-3xl font-semibold tracking-tight text-white">{value}</p>
    </div>
  );
}

function Panel({ title, children, id }: { title: string; children: React.ReactNode; id?: string }) {
  return (
    <section id={id} className="scroll-mt-28 rounded-[1.75rem] border border-white/10 bg-white/5 p-5 shadow-xl shadow-black/15">
      <h3 className="text-lg font-semibold text-white">{title}</h3>
      <div className="mt-4">{children}</div>
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  step,
  asSelect = false,
  options = [],
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  step?: string;
  asSelect?: boolean;
  options?: Array<{ label: string; value: string }>;
}) {
  return (
    <label className="grid gap-2 text-sm text-slate-200">
      <span>{label}</span>
      {asSelect ? (
        <select value={value} onChange={(event) => onChange(event.target.value)} className="rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 outline-none focus:border-amber-300/60">
          <option value="">Select...</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>{option.label}</option>
          ))}
        </select>
      ) : (
        <input value={value} type={type} step={step} onChange={(event) => onChange(event.target.value)} className="rounded-2xl border border-white/10 bg-slate-950/50 px-4 py-3 outline-none focus:border-amber-300/60" />
      )}
    </label>
  );
}

function StatusBadge({ product }: { product: Product }) {
  if (product.quantity === 0) {
    return <span className="rounded-full bg-slate-500/20 px-3 py-1 text-xs font-medium text-slate-200">Out of stock</span>;
  }

  if (product.lowStock) {
    return <span className="rounded-full bg-rose-500/20 px-3 py-1 text-xs font-medium text-rose-100">Low stock</span>;
  }

  return <span className="rounded-full bg-emerald-500/20 px-3 py-1 text-xs font-medium text-emerald-100">In stock</span>;
}

function Toast({ tone, children }: { tone: "success" | "error"; children: React.ReactNode }) {
  return (
    <div className={`fixed bottom-4 right-4 rounded-2xl border px-4 py-3 text-sm shadow-xl ${tone === "success" ? "border-emerald-400/20 bg-emerald-500/10 text-emerald-100" : "border-rose-400/20 bg-rose-500/10 text-rose-100"}`}>
      {children}
    </div>
  );
}