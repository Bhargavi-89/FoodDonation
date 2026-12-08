const mongoose = require("mongoose");

const notificationSchema = new mongoose.Schema({

    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "User",
        required: true
    },

    donation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Donation",
        default: null
    },

    title: {
        type: String,
        required: true
    },

    message: {
        type: String,
        required: true
    },

    type: {
        type: String,
        enum: [
            "accepted",
            "rejected",
            "assigned",
            "picked_up",
            "delivered",
            "general"
        ],
        default: "general"
    },

    isRead: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});


module.exports =
    mongoose.models.Notification ||
    mongoose.model(
        "Notification",
        notificationSchema
    );