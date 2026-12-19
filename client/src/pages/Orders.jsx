import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { io } from "socket.io-client";
import { useAuth } from "../AuthContext";
import { api } from "../api";

const WORKER_URL = import.meta.env.VITE_WORKER_URL || "http://localhost:5000";

const STATUS = {
  placed: { label: "Placed", style: "bg-blue-100 text-blue-700" },
  preparing: { label: "Preparing", style: "bg-yellow-100 text-yellow-700" },
  out_for_delivery: { label: "Out for delivery", style: "bg-purple-100 text-purple-700" },
  delivered: { label: "Delivered", style: "bg-green-100 text-green-700" },
  cancelled: { label: "Cancelled", style: "bg-red-100 text-red-700" },
};

export default function Orders() {
  const { token, logout } = useAuth();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [live, setLive] = useState(false);

  // Load existing orders
  useEffect(() => {
    api("/orders/my", { token })
      .then((data) => setOrders(data.orders))
      .catch((err) => {
        if (err.status === 401) logout();
        else setError(err.message);
      })
      .finally(() => setLoading(false));
  }, [token, logout]);

  // Open the live line
  useEffect(() => {
    const socket = io(WORKER_URL, { auth: { token } });

    socket.on("connect", () => setLive(true));
    socket.on("disconnect", () => setLive(false));
    socket.on("connect_error", () => setLive(false));

    socket.on("order_update", (update) => {
      setOrders((prev) => {
        const exists = prev.some((o) => o.id === update.orderId);
        if (exists) {
          return prev.map((o) =>
            o.id === update.orderId ? { ...o, status: update.status } : o
          );
        }
        // A brand new order: add it at the top
        return [
          {
            id: update.orderId,
            status: update.status,
            total: update.total,
            created_at: new Date().toISOString(),
          },
          ...prev,
        ];
      });
    });

    return () => socket.disconnect();
  }, [token]);

  return (
    <div className="min-h-screen bg-orange-50">
      <header className="bg-white shadow">
        <div className="max-w-3xl mx-auto flex items-center justify-between p-4">
          <h1 className="text-xl font-bold text-orange-600">My orders</h1>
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

      <main className="max-w-3xl mx-auto p-4 space-y-3">
        {loading && <p className="text-gray-500">Loading orders...</p>}
        {error && <p className="text-red-600">{error}</p>}
        {!loading && !error && orders.length === 0 && (
          <p className="text-gray-500">You haven't placed any orders yet.</p>
        )}

        {orders.map((o) => {
          const s = STATUS[o.status] || { label: o.status, style: "bg-gray-100 text-gray-700" };
          return (
            <div
              key={o.id}
              className="bg-white rounded-xl shadow p-4 flex items-center justify-between"
            >
              <div>
                <p className="font-medium">Order #{o.id}</p>
                <p className="text-sm text-gray-500">
                  {new Date(o.created_at).toLocaleString()}
                </p>
                <p className="text-orange-600 font-semibold mt-1">₹{o.total}</p>
              </div>
              <span className={`px-3 py-1 rounded-full text-sm font-medium ${s.style}`}>
                {s.label}
              </span>
            </div>
          );
        })}
      </main>
    </div>
  );
}