import { useAuth } from "../AuthContext";

export default function Home() {
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-orange-50 p-6">
      <div className="max-w-xl mx-auto bg-white rounded-2xl shadow p-6">
        <h1 className="text-xl font-bold">Welcome, {user.name}</h1>
        <p className="text-gray-500 text-sm">Role: {user.role}</p>
        <button
          onClick={logout}
          className="mt-4 bg-gray-800 text-white rounded-lg px-4 py-2"
        >
          Log out
        </button>
      </div>
    </div>
  );
}