
const mongoose = require("mongoose");

const ngoSchema = new mongoose.Schema({

    // ===============================
    // Basic NGO Details
    // ===============================

    name: {
        type: String,
        required: true
    },

    profileImage: {
    type: String,
    default: ""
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

    role: {
        type: String,
        default: "ngo"
    },


    // ===============================
    // Verification Status
    // ===============================

    status: {
        type: String,
        enum: ["pending", "verified", "rejected"],
        default: "pending"
    },


    // ===============================
    // NGO Verification Details
    // ===============================

    address: {
        type: String,
        default: ""
    },

    registrationNumber: {
        type: String,
        default: ""
    },

    description: {
        type: String,
        default: ""
    },

    capacity: {
        type: Number,
        default: 0
    },

    operatingArea: {
        type: String,
        default: ""
    },


    // ===============================
    // Verification Result
    // ===============================

    verificationScore: {
        type: Number,
        default: 0
    },

    verificationRemarks: {
        type: String,
        default: ""
    },

    verifiedAt: {
        type: Date,
        default: null
    }

}, { timestamps: true });


module.exports = mongoose.model("NGO", ngoSchema);

