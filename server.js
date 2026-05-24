// Import the required packages
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors'); // Required for front-end communication

const app = express();
const PORT = 3000; // You can use any port, e.g., 3000

// Middleware
app.use(cors()); // Allow all cross-origin requests
app.use(express.json()); // To parse JSON bodies from incoming requests

// MongoDB Connection URI (Replace <PASSWORD> and <DBNAME> with your actual details)
// IMPORTANT: Replace the entire string with your actual MongoDB connection string.
const MONGODB_URI = 'mongodb+srv://<USERNAME>:<PASSWORD>@cluster0.a9y4pqa.mongodb.net/expense_tracker?retryWrites=true&w=majority';

mongoose.connect(MONGODB_URI)
  .then(() => console.log('Connected to MongoDB successfully!'))
  .catch(err => console.error('MongoDB connection error:', err));

// --- Transaction Schema ---
const transactionSchema = new mongoose.Schema({
    amount: { type: Number, required: true },
    category: { type: String, required: true },
    description: { type: String, trim: true },
    date: { type: Date, default: Date.now },
    currency: { type: String, default: 'INR' } // Updated default to 'INR'
});

const Transaction = mongoose.model('Transaction', transactionSchema);

// --- API Routes ---

// 1. GET all transactions
app.get('/transactions', async (req, res) => {
    try {
        // Sort by date descending
        const transactions = await Transaction.find().sort({ date: -1 });
        res.status(200).json(transactions);
    } catch (err) {
        console.error('Error fetching transactions:', err);
        res.status(500).json({ message: 'Error fetching transactions', error: err.message });
    }
});

// 2. POST a new transaction
app.post('/transactions', async (req, res) => {
    try {
        const newTransaction = new Transaction(req.body);
        const savedTransaction = await newTransaction.save();
        res.status(201).json(savedTransaction); // 201 Created
    } catch (err) {
        console.error('Error saving transaction:', err);
        // Send a 400 status for validation errors
        res.status(400).json({ message: 'Error saving transaction', error: err.message });
    }
});

// 3. DELETE a transaction
app.delete('/transactions/:id', async (req, res) => {
    try {
        const result = await Transaction.findByIdAndDelete(req.params.id);
        if (!result) {
            return res.status(404).json({ message: 'Transaction not found' });
        }
        res.status(200).json({ message: 'Transaction deleted successfully!' });
    } catch (err) {
        console.error('Error deleting transaction:', err);
        res.status(500).json({ message: 'Error deleting transaction', error: err.message });
    }
});

// Start the server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});