
const mongoose = require("mongoose");

const foodRequestSchema = new mongoose.Schema({

    ngo: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "NGO",
        required: true
    },

    foodName: {
        type: String,
        required: true
    },

    quantity: {
        type: Number,
        required: true
    },

    peopleToFeed: {
    type: Number,
    required: [true, "Number of people to feed is required"],
    min: [1, "Number of people must be at least 1"]
},

    fulfilledQuantity: {
    type: Number,
    default: null,
    min: 0
},

fulfilledAt: {
    type: Date,
    default: null
},

    unit: {
        type: String,
        default: "kg"
    },

    requiredDate: {
        type: Date,
        required: true
    },

    description: {
        type: String,
        default: ""
    },
    status: {
    type: String,
    enum: [
        "pending",
        "partially_fulfilled",
        "fulfilled",
        "cancelled"
    ],
    default: "pending"
},

    isTestData: {
        type: Boolean,
        default: false
    }

}, {
    timestamps: true
});

module.exports =
    mongoose.models.FoodRequest ||
    mongoose.model(
        "FoodRequest",
        foodRequestSchema
    );
