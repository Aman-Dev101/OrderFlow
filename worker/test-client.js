import { io } from "socket.io-client";

const token = process.argv[2];
const socket = io("http://localhost:5000", { auth: { token } });

socket.on("connect", () => console.log("Connected. Waiting for live updates..."));
socket.on("connect_error", (err) => console.log("Connection failed:", err.message));
socket.on("order_update", (data) => console.log("LIVE UPDATE:", data));