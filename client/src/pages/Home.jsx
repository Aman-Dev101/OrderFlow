import { useEffect, useState } from "react";
import { useAuth } from "../AuthContext";
import { Link } from "react-router-dom";
import { api } from "../api";

export default function Home() {
  const { user, token, logout } = useAuth();
  const [items, setItems] = useState([]);
  const [cart, setCart] = useState({});
  const [loading, setLoading] = useState(true);
  const [placing, setPlacing] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);

  useEffect(() => {
    api("/menu")
      .then((data) => setItems(data.items.filter((i) => i.is_available)))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  const add = (id) =>
    setCart((c) => ({ ...c, [id]: Math.min((c[id] || 0) + 1, 20) }));

  const remove = (id) =>
    setCart((c) => {
      const next = { ...c };
      if (next[id] > 1) next[id] -= 1;
      else delete next[id];
      return next;
    });

  const cartItems = items
    .filter((i) => cart[i.id])
    .map((i) => ({ ...i, quantity: cart[i.id] }));

  const total = cartItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

  const categories = [...new Set(items.map((i) => i.category))];

  const placeOrder = async () => {
    setError("");
    setSuccess(null);
    setPlacing(true);
    try {
      const data = await api("/orders", {
        method: "POST",
        token,
        body: {
          items: cartItems.map((i) => ({
            menuItemId: i.id,
            quantity: i.quantity,
          })),
        },
      });
      setSuccess(data.order);
      setCart({});
    } catch (err) {
      if (err.status === 401) {
        logout();
        return;
      }
      setError(err.message);
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="min-h-screen bg-orange-50">
      <header className="bg-white shadow">
        <div className="max-w-5xl mx-auto flex items-center justify-between p-4">
          <h1 className="text-xl font-bold text-orange-600">OrderFlow</h1>
          <div className="flex items-center gap-3 text-sm">
                        {user.role === "admin" && (
              <Link to="/admin" className="text-orange-600 font-medium">
                Admin
              </Link>
            )}
           <Link to="/orders" className="text-orange-600 font-medium">
              My orders
            </Link>
            <span className="text-gray-600">
              {user.name} ({user.role})
            </span>
            <button
              onClick={logout}
              className="bg-gray-800 text-white rounded-lg px-3 py-1"
            >
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto p-4 grid gap-6 lg:grid-cols-3">
        {/* Menu */}
        <section className="lg:col-span-2 space-y-6">
          {loading && <p className="text-gray-500">Loading menu...</p>}
          {!loading && items.length === 0 && (
            <p className="text-gray-500">The menu is empty right now.</p>
          )}

          {categories.map((cat) => (
            <div key={cat}>
              <h2 className="text-lg font-semibold mb-2">{cat}</h2>
              <div className="space-y-3">
                {items
                  .filter((i) => i.category === cat)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="bg-white rounded-xl shadow p-4 flex items-center justify-between"
                    >
                      <div>
                        <p className="font-medium">{item.name}</p>
                        {item.description && (
                          <p className="text-sm text-gray-500">
                            {item.description}
                          </p>
                        )}
                        <p className="text-orange-600 font-semibold mt-1">
                          ₹{item.price}
                        </p>
                      </div>
                      <button
                        onClick={() => add(item.id)}
                        className="bg-orange-500 hover:bg-orange-600 text-white rounded-lg px-4 py-2"
                      >
                        Add
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          ))}
        </section>

        {/* Cart */}
        <aside className="bg-white rounded-xl shadow p-4 h-fit space-y-3 lg:sticky lg:top-4">
          <h2 className="text-lg font-semibold">Your cart</h2>

          {cartItems.length === 0 && (
            <p className="text-sm text-gray-500">Your cart is empty.</p>
          )}

          {cartItems.map((i) => (
            <div key={i.id} className="flex items-center justify-between text-sm">
              <span>{i.name}</span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => remove(i.id)}
                  className="w-6 h-6 rounded bg-gray-200"
                >
                  -
                </button>
                <span>{i.quantity}</span>
                <button
                  onClick={() => add(i.id)}
                  className="w-6 h-6 rounded bg-gray-200"
                >
                  +
                </button>
              </div>
            </div>
          ))}

          {cartItems.length > 0 && (
            <>
              <div className="border-t pt-3 flex justify-between font-semibold">
                <span>Total</span>
                <span>₹{total}</span>
              </div>
              <button
                onClick={placeOrder}
                disabled={placing}
                className="w-full bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-lg py-2 disabled:opacity-50"
              >
                {placing ? "Placing order..." : "Place order"}
              </button>
            </>
          )}

          {error && <p className="text-red-600 text-sm">{error}</p>}

          {success && (
            <p className="text-green-700 text-sm bg-green-50 rounded-lg p-3">
              Order #{success.id} placed. Total ₹{success.total}.
            </p>
          )}
        </aside>
      </main>
    </div>
  );
}