require("dotenv").config();
const express = require("express"); // Added this
const mongoose = require("mongoose"); // Added this
const cors = require("cors");
const Transaction = require("./models/Transaction");

const app = express();

// ================= MIDDLEWARE =================

// 1. Configure CORS (Do this BEFORE routes)
app.use(cors({
  origin: function (origin, callback) {
    // Allow all origins for development
    callback(null, true);
  },
  methods: ["GET", "POST", "DELETE", "PUT"],
  credentials: true
}));

// 2. Parse JSON bodies
app.use(express.json());

// ================= DB CONNECT =================
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("MongoDB Connected ✅"))
  .catch(err => console.error("MongoDB Connection Error ❌:", err));

// ================= ROUTES =================

// ➕ Add Transaction
app.post("/api/transactions", async (req, res) => {
  try {
    const newTx = new Transaction(req.body);
    const saved = await newTx.save();
    res.json(saved);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// 📥 Get All Transactions
app.get("/api/transactions", async (req, res) => {
  try {
    const data = await Transaction.find().sort({ date: -1 });
    res.json(data);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ❌ Delete Transaction
app.delete("/api/transactions/:id", async (req, res) => {
  try {
    await Transaction.findByIdAndDelete(req.params.id);
    res.json({ message: "Deleted successfully" });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ================= START SERVER =================
const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
  console.log(`Server running on port ${PORT} 🚀`);
});