
const mongoose = require("mongoose");

const userSchema = new mongoose.Schema({

    // Basic User Details
    name: {
        type: String,
        required: true
    },

    email: {
        type: String,
        required: true,
        unique: true
    },

    phone: {
        type: String,
        required: true
    },

    password: {
        type: String,
        required: true
    },

    // User Role
    role: {
        type: String,
        enum: ["donor", "volunteer", "admin"],
        required: true
    },

    // Verification Status
    status: {
        type: String,
        enum: ["pending", "verified", "rejected"],
        default: "pending"
    }

}, { timestamps: true });

module.exports = mongoose.model("User", userSchema);
