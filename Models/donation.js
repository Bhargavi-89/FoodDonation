const mongoose = require("mongoose");

const donationSchema = new mongoose.Schema({

    donor: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    ngo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "NGO",
        required: true
    },

    volunteer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        default: null
    },

    foodName: {
        type: String,
        required: true
    },

    quantity: {
        type: Number,
        required: true
    },

    unit: {
        type: String,
        default: "meals"
    },

    // Estimated number of people that can be served
    estimatedMeals: {
        type: Number,
        default: 0
    },

    description: {
        type: String,
        default: ""
    },

    pickupAddress: {
        type: String,
        required: true
    },

    deliveryAddress: {
        type: String,
        required: true
    },

    expiryTime: {
        type: Date,
        required: true
    },

    // Dynamic Priority Scoring
    priorityScore: {
        type: Number,
        default: 0
    },

    priorityLevel: {
        type: String,
        enum: ["Low", "Medium", "High"],
        default: "Low"
    },

    status: {
        type: String,
        enum: [
            "pending_ngo",
            "ngo_accepted",
            "ngo_rejected",
            "volunteer_assigned",
            "picked_up",
            "delivered",
            "cancelled"
        ],
        default: "pending_ngo"
    },
    requestId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "FoodRequest",
    default: null
}

}, {
    timestamps: true
});

module.exports = mongoose.model("Donation", donationSchema);