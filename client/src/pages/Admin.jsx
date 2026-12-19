import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import { useAuth } from "../AuthContext";
import { api } from "../api";

const WORKER_URL = import.meta.env.VITE_WORKER_URL || "http://localhost:5000";

const STATUSES = [
  { value: "placed", label: "Placed" },
  { value: "preparing", label: "Preparing" },
  { value: "out_for_delivery", label: "Out for delivery" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

export default function Admin() {
  const { token, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await api("/orders/all", { token });
      setOrders(data.orders);
      setError("");
    } catch (err) {
      if (err.status === 401) logout();
      else setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [token, logout]);

  useEffect(() => {
    load();
  }, [load]);

  // Live line: reload the list when a new order arrives
  useEffect(() => {
    const socket = io(WORKER_URL, { auth: { token } });
    socket.on("connect", () => setLive(true));
    socket.on("disconnect", () => setLive(false));
    socket.on("connect_error", () => setLive(false));
    socket.on("new_order", () => load());
    return () => socket.disconnect();
  }, [token, load]);

  const changeStatus = async (id, status) => {
    setBusyId(id);
    setError("");
    try {
      await api(`/orders/${id}/status`, {
        method: "PATCH",
        token,
        body: { status },
      });
      setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, status } : o)));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="min-h-screen bg-orange-50">
      <header className="bg-white shadow">
        <div className="max-w-5xl mx-auto flex items-center justify-between p-4">
          <h1 className="text-xl font-bold text-orange-600">Admin dashboard</h1>
          <div className="flex items-center gap-4 text-sm">
            <span className="flex items-center gap-1 text-gray-600">
              <span
                className={`w-2 h-2 rounded-full ${
                  live ? "bg-green-500" : "bg-gray-400"
                }`}
              />
              {live ? "Live" : "Offline"}
            </span>
            <Link to="/" className="text-orange-600 font-medium">
              Back to menu
            </Link>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4">
        {loading && <p className="text-gray-500">Loading orders...</p>}
        {error && <p className="text-red-600 mb-3">{error}</p>}
        {!loading && orders.length === 0 && (
          <p className="text-gray-500">No orders yet.</p>
        )}

        {orders.length > 0 && (
          <div className="bg-white rounded-xl shadow overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead className="bg-gray-50 text-gray-500">
                <tr>
                  <th className="p-3">Order</th>
                  <th className="p-3">Customer</th>
                  <th className="p-3">Total</th>
                  <th className="p-3">Placed at</th>
                  <th className="p-3">Status</th>
                </tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-t">
                    <td className="p-3 font-medium">#{o.id}</td>
                    <td className="p-3">{o.customer}</td>
                    <td className="p-3">₹{o.total}</td>
                    <td className="p-3">
                      {new Date(o.created_at).toLocaleString()}
                    </td>
                    <td className="p-3">
                      <select
                        value={o.status}
                        disabled={busyId === o.id}
                        onChange={(e) => changeStatus(o.id, e.target.value)}
                        className="border border-gray-300 rounded-lg px-2 py-1 disabled:opacity-50"
                      >
                        {STATUSES.map((s) => (
                          <option key={s.value} value={s.value}>
                            {s.label}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}