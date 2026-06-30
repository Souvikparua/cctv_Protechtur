"use client";

import { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  Clock, CheckCircle2, XCircle, AlertTriangle, UserCheck, RefreshCw,
  History, Search, MapPin, Phone, Package, ChevronRight, X, Users,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

// ─── Types ────────────────────────────────────────────────────────────────────

type AssignmentOrder = {
  order_id: number;
  order_number: string;
  customer_name: string;
  customer_phone: string;
  pincode: string;
  installation_address: string;
  total_amount: number;
  status: string;
  assignment_method: string;
  dealer_response_status: string;
  assigned_at: string;
  assignment_expiry_time: string;
  dealer_id: number | null;
  dealer_name: string | null;
  dealer_phone: string | null;
  response_deadline: string | null;
  request_sequence: number | null;
  dealer_distance_km: number | null;
  expiry_hours_remaining: number | null;
  deadline_hours_remaining: number | null;
  dealers_tried?: number;
  dealer_attempts?: any[];
  order_items: Array<{ item_name: string; quantity: number; total_price: number }>;
};

type HistoryEntry = {
  id: number;
  order_id: number;
  dealer_id: number | null;
  dealer_name: string | null;
  dealer_phone: string | null;
  assigned_by: string;
  assigned_by_admin_name: string | null;
  assignment_method: string;
  status: string;
  sequence: number;
  assigned_at: string;
  responded_at: string | null;
  expiry_time: string | null;
  remarks: string | null;
};

type Dealer = {
  dealer_id: number;
  unique_dealer_id: string;
  business_name: string;
  full_name: string;
  phone_number: string;
  district: string;
  state: string;
  distance_km: number | null;
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  return new Date(d).toLocaleString("en-IN", {
    day: "2-digit", month: "short", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

function fmtHours(h: number | null | undefined) {
  if (h === null || h === undefined) return "—";
  if (h < 0) return "Expired";
  const hrs = Math.floor(h);
  const mins = Math.round((h - hrs) * 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

function statusBadge(status: string) {
  const map: Record<string, string> = {
    Pending: "bg-yellow-100 text-yellow-800",
    Accepted: "bg-green-100 text-green-800",
    Rejected: "bg-red-100 text-red-800",
    Expired: "bg-gray-100 text-gray-700",
    Cancelled: "bg-slate-100 text-slate-600",
  };
  return map[status] ?? "bg-slate-100 text-slate-600";
}

// ─── History Modal ────────────────────────────────────────────────────────────

function HistoryModal({ orderId, orderNumber, onClose }: {
  orderId: number; orderNumber: string; onClose: () => void;
}) {
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [log, setLog] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/admin/assignment?type=history&orderId=${orderId}`)
      .then(r => r.json())
      .then(d => {
        if (d.success) { setHistory(d.history); setLog(d.allocation_log); }
      })
      .finally(() => setLoading(false));
  }, [orderId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-2xl max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b">
          <div>
            <h2 className="text-lg font-bold text-[#0f172a]">Assignment History</h2>
            <p className="text-xs text-slate-500 mt-0.5">Order {orderNumber}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="overflow-y-auto flex-1 p-5 space-y-6">
          {loading ? (
            <div className="flex items-center justify-center py-8">
              <RefreshCw className="w-6 h-6 animate-spin text-slate-400" />
            </div>
          ) : (
            <>
              {/* Assignment history */}
              <div>
                <h3 className="text-sm font-semibold text-[#0f172a] mb-3 uppercase tracking-wider">
                  Dealer Assignment Trail
                </h3>
                {history.length === 0 ? (
                  <p className="text-xs text-slate-400">No assignment history yet.</p>
                ) : (
                  <div className="space-y-3">
                    {history.map(h => (
                      <div key={h.id} className="border rounded-lg p-3 text-sm">
                        <div className="flex items-center justify-between mb-1">
                          <span className="font-semibold text-[#0f172a]">
                            #{h.sequence} — {h.dealer_name ?? "Unknown Dealer"}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${statusBadge(h.status)}`}>
                            {h.status}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 space-y-0.5">
                          <p>Method: <span className="font-medium text-slate-700">{h.assignment_method}</span>
                            {h.assigned_by === 'Admin' && h.assigned_by_admin_name &&
                              <> · By admin: <span className="font-medium">{h.assigned_by_admin_name}</span></>}</p>
                          <p>Assigned: {fmtDate(h.assigned_at)}</p>
                          {h.responded_at && <p>Responded: {fmtDate(h.responded_at)}</p>}
                          {h.expiry_time && <p>Window expiry: {fmtDate(h.expiry_time)}</p>}
                          {h.remarks && <p className="italic text-slate-400">{h.remarks}</p>}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Allocation log */}
              <div>
                <h3 className="text-sm font-semibold text-[#0f172a] mb-3 uppercase tracking-wider">
                  System Allocation Log
                </h3>
                {log.length === 0 ? (
                  <p className="text-xs text-slate-400">No log entries.</p>
                ) : (
                  <div className="space-y-2">
                    {log.map(l => (
                      <div key={l.id} className="flex items-start gap-2 text-xs text-slate-600">
                        <span className="shrink-0 mt-0.5 w-2 h-2 rounded-full bg-slate-300" />
                        <div>
                          <span className="font-medium text-[#0f172a]">{l.log_type}</span>
                          {l.dealer_name && <> → <span className="text-slate-500">{l.dealer_name}</span></>}
                          {" "}<span>{l.message}</span>
                          <span className="ml-2 text-slate-400">{fmtDate(l.created_at)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Manual Assign Modal ──────────────────────────────────────────────────────

function ManualAssignModal({ order, adminId, onClose, onAssigned }: {
  order: AssignmentOrder; adminId: string; onClose: () => void; onAssigned: () => void;
}) {
  const [dealers, setDealers] = useState<Dealer[]>([]);
  const [loadingDealers, setLoadingDealers] = useState(true);
  const [selectedDealer, setSelectedDealer] = useState<Dealer | null>(null);
  const [remarks, setRemarks] = useState("");
  const [assigning, setAssigning] = useState(false);
  const [search, setSearch] = useState("");

  useEffect(() => {
    fetch(`/api/admin/assignment?type=dealers&pincode=${order.pincode}`)
      .then(r => r.json())
      .then(d => { if (d.success) setDealers(d.dealers); })
      .finally(() => setLoadingDealers(false));
  }, [order.pincode]);

  const filtered = dealers.filter(d =>
    d.business_name.toLowerCase().includes(search.toLowerCase()) ||
    d.district?.toLowerCase().includes(search.toLowerCase())
  );

  const handleAssign = async () => {
    if (!selectedDealer) return;
    setAssigning(true);
    try {
      const res = await fetch("/api/admin/assignment", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "manual_assign",
          orderId: order.order_id,
          dealerId: selectedDealer.dealer_id,
          adminId,
          remarks,
        }),
      });
      const data = await res.json();
      if (data.success) {
        alert(`Order ${order.order_number} assigned to ${selectedDealer.business_name}`);
        onAssigned();
        onClose();
      } else {
        alert("Error: " + (data.error || "Assignment failed"));
      }
    } finally {
      setAssigning(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between p-5 border-b">
          <div>
            <h2 className="text-lg font-bold text-[#0f172a]">Manual Dealer Assignment</h2>
            <p className="text-xs text-slate-500 mt-0.5">Order {order.order_number} · {order.customer_name}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          <Input
            placeholder="Search dealer by name or district…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="text-sm"
          />
          {loadingDealers ? (
            <div className="flex items-center justify-center py-6">
              <RefreshCw className="w-5 h-5 animate-spin text-slate-400" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-xs text-slate-400 text-center py-4">No active dealers found.</p>
          ) : (
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {filtered.map(d => (
                <button
                  key={d.dealer_id}
                  onClick={() => setSelectedDealer(d)}
                  className={`w-full text-left p-3 rounded-lg border text-sm transition-all ${
                    selectedDealer?.dealer_id === d.dealer_id
                      ? "border-[#0f172a] bg-slate-50"
                      : "border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <div className="font-semibold text-[#0f172a]">{d.business_name}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {d.district}, {d.state}
                    {d.distance_km != null && <> · {d.distance_km} km</>}
                    {" · "}{d.phone_number}
                  </div>
                </button>
              ))}
            </div>
          )}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-1">Remarks (optional)</label>
            <Input
              placeholder="Reason for manual assignment…"
              value={remarks}
              onChange={e => setRemarks(e.target.value)}
              className="text-sm"
            />
          </div>
        </div>
        <div className="p-5 border-t flex justify-end gap-3">
          <Button variant="outline" onClick={onClose} disabled={assigning}>Cancel</Button>
          <Button
            onClick={handleAssign}
            disabled={!selectedDealer || assigning}
            className="bg-[#0f172a] text-white hover:bg-[#1e293b]"
          >
            {assigning ? "Assigning…" : "Assign Dealer"}
          </Button>
        </div>
      </div>
    </div>
  );
}

// ─── Order Card ───────────────────────────────────────────────────────────────

function OrderCard({
  order, tab, adminId, onViewHistory, onAssigned,
}: {
  order: AssignmentOrder;
  tab: "pending" | "expired";
  adminId: string;
  onViewHistory: (o: AssignmentOrder) => void;
  onAssigned: () => void;
}) {
  const [showAssign, setShowAssign] = useState(false);
  const isUrgent = tab === "pending" && (order.expiry_hours_remaining ?? 99) < 6;

  return (
    <>
      <div className={`bg-white rounded-xl border shadow-sm p-4 space-y-3 ${
        isUrgent ? "border-red-300" : "border-slate-200"
      }`}>
        {/* Header */}
        <div className="flex items-start justify-between gap-2">
          <div>
            <p className="text-xs text-slate-400 font-mono">{order.order_number}</p>
            <p className="text-sm font-bold text-[#0f172a]">{order.customer_name}</p>
            <div className="flex items-center gap-1 text-xs text-slate-500 mt-0.5">
              <Phone className="w-3 h-3" /> {order.customer_phone}
              <span className="mx-1">·</span>
              <MapPin className="w-3 h-3" /> {order.pincode}
            </div>
          </div>
          <div className="text-right shrink-0">
            <p className="text-sm font-bold text-[#0f172a]">₹{Number(order.total_amount).toLocaleString("en-IN")}</p>
            <span className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
              order.assignment_method === "Manual"
                ? "bg-purple-100 text-purple-700"
                : "bg-blue-100 text-blue-700"
            }`}>
              {order.assignment_method}
            </span>
          </div>
        </div>

        {/* Dealer / timing info */}
        {tab === "pending" && (
          <div className="bg-slate-50 rounded-lg p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Assigned dealer:</span>
              <span className="font-semibold text-[#0f172a]">{order.dealer_name ?? "—"}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Response deadline:</span>
              <span className={`font-semibold ${(order.deadline_hours_remaining ?? 99) < 1 ? "text-red-600" : "text-slate-700"}`}>
                {fmtHours(order.deadline_hours_remaining)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">24-hr window expires:</span>
              <span className={`font-semibold ${isUrgent ? "text-red-600" : "text-slate-700"}`}>
                {fmtHours(order.expiry_hours_remaining)}
              </span>
            </div>
            {order.dealer_distance_km != null && (
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Distance:</span>
                <span className="font-semibold text-slate-700">{order.dealer_distance_km} km</span>
              </div>
            )}
          </div>
        )}

        {tab === "expired" && (
          <div className="bg-red-50 rounded-lg p-3 text-xs space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Dealers tried:</span>
              <span className="font-semibold text-[#0f172a]">{order.dealers_tried ?? 0}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-500">Last assigned:</span>
              <span className="font-semibold text-slate-700">{fmtDate(order.assigned_at)}</span>
            </div>
            {order.dealer_attempts && order.dealer_attempts.length > 0 && (
              <div className="mt-1 space-y-0.5">
                <p className="text-slate-400 uppercase tracking-wider text-[10px]">Attempted dealers:</p>
                {order.dealer_attempts.map((a, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <span className="text-slate-600">{a.dealer_name}</span>
                    <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-medium ${statusBadge(
                      a.status === "expired" ? "Expired" : a.status === "declined" ? "Rejected" : "Cancelled"
                    )}`}>
                      {a.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Items summary */}
        {order.order_items && order.order_items.length > 0 && (
          <div className="flex items-center gap-1 text-xs text-slate-500">
            <Package className="w-3 h-3" />
            {order.order_items.slice(0, 2).map((it, i) => (
              <span key={i}>{it.item_name} ×{it.quantity}{i < Math.min(order.order_items.length, 2) - 1 ? "," : ""}</span>
            ))}
            {order.order_items.length > 2 && <span>+{order.order_items.length - 2} more</span>}
          </div>
        )}

        {/* Actions */}
        <div className="flex items-center gap-2 pt-1">
          <Button
            variant="outline"
            size="sm"
            onClick={() => onViewHistory(order)}
            className="flex-1 text-xs border-slate-300 text-slate-600"
          >
            <History className="w-3 h-3 mr-1" /> History
          </Button>
          {tab === "expired" && (
            <Button
              size="sm"
              onClick={() => setShowAssign(true)}
              className="flex-1 text-xs bg-[#0f172a] text-white hover:bg-[#1e293b]"
            >
              <UserCheck className="w-3 h-3 mr-1" /> Assign Dealer
            </Button>
          )}
        </div>
      </div>

      {showAssign && (
        <ManualAssignModal
          order={order}
          adminId={adminId}
          onClose={() => setShowAssign(false)}
          onAssigned={onAssigned}
        />
      )}
    </>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────

export default function AssignmentManagementPage() {
  const router = useRouter();
  const [adminId, setAdminId] = useState("");
  const [tab, setTab] = useState<"pending" | "expired">("pending");

  const [pendingOrders, setPendingOrders] = useState<AssignmentOrder[]>([]);
  const [expiredOrders, setExpiredOrders] = useState<AssignmentOrder[]>([]);
  const [loading, setLoading] = useState(true);

  const [historyOrder, setHistoryOrder] = useState<AssignmentOrder | null>(null);
  const [search, setSearch] = useState("");

  useEffect(() => {
    const id = localStorage.getItem("adminId") || "";
    setAdminId(id);
    if (!id) {
      router.push("/admin/login");
      return;
    }
    void loadAll();
    const interval = setInterval(() => void loadAll(), 60000);
    return () => clearInterval(interval);
  }, []);

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [p, e] = await Promise.all([
        fetch("/api/admin/assignment?type=pending").then(r => r.json()),
        fetch("/api/admin/assignment?type=expired").then(r => r.json()),
      ]);
      if (p.success) setPendingOrders(p.orders);
      if (e.success) setExpiredOrders(e.orders);
    } finally {
      setLoading(false);
    }
  }, []);

  const displayOrders = (tab === "pending" ? pendingOrders : expiredOrders).filter(o => {
    const q = search.toLowerCase();
    return (
      o.order_number?.toLowerCase().includes(q) ||
      o.customer_name?.toLowerCase().includes(q) ||
      o.pincode?.includes(q) ||
      o.dealer_name?.toLowerCase().includes(q)
    );
  });

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-6 lg:p-10">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-[#0f172a] font-orbitron uppercase tracking-wider">
          Assignment Management
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Track dealer assignments, handle escalations, and manually assign orders.
        </p>
      </div>

      {/* Summary cards */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <Card className="border-none shadow-sm bg-white">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-yellow-100 rounded-lg">
              <Clock className="w-6 h-6 text-yellow-700" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Pending Acceptance</p>
              <p className="text-2xl font-bold text-[#0f172a]">{pendingOrders.length}</p>
            </div>
          </CardContent>
        </Card>
        <Card className="border-none shadow-sm bg-white">
          <CardContent className="p-4 flex items-center gap-4">
            <div className="p-3 bg-red-100 rounded-lg">
              <AlertTriangle className="w-6 h-6 text-red-700" />
            </div>
            <div>
              <p className="text-xs text-slate-500 font-semibold uppercase">Needs Manual Assignment</p>
              <p className="text-2xl font-bold text-red-700">{expiredOrders.length}</p>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-lg p-1 mb-5 w-fit">
        {(["pending", "expired"] as const).map(t => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-md text-sm font-semibold transition-all ${
              tab === t
                ? "bg-[#0f172a] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            {t === "pending"
              ? `Pending Acceptance (${pendingOrders.length})`
              : `Needs Manual Assignment (${expiredOrders.length})`}
          </button>
        ))}
      </div>

      {/* Search + Refresh */}
      <div className="flex items-center gap-3 mb-5">
        <div className="relative flex-1 max-w-sm">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
          <Input
            placeholder="Search orders, customers, dealers…"
            value={search}
            onChange={e => setSearch(e.target.value)}
            className="pl-9 text-sm"
          />
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={loadAll}
          disabled={loading}
          className="text-slate-600"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </Button>
      </div>

      {/* Order list */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <RefreshCw className="w-8 h-8 animate-spin text-slate-400" />
        </div>
      ) : displayOrders.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 text-slate-400">
          <CheckCircle2 className="w-12 h-12 mb-3 text-green-400" />
          <p className="text-sm font-semibold">
            {tab === "pending" ? "No orders pending dealer acceptance." : "No orders need manual assignment."}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {displayOrders.map(o => (
            <OrderCard
              key={o.order_id}
              order={o}
              tab={tab}
              adminId={adminId}
              onViewHistory={setHistoryOrder}
              onAssigned={loadAll}
            />
          ))}
        </div>
      )}

      {/* History modal */}
      {historyOrder && (
        <HistoryModal
          orderId={historyOrder.order_id}
          orderNumber={historyOrder.order_number}
          onClose={() => setHistoryOrder(null)}
        />
      )}
    </div>
  );
}
