const mongoose = require("mongoose");

const ratingSchema = new mongoose.Schema({

    donation: {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Donation",
        required: true
    },
    volunteer: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true
},

    reviewer: {
        type: mongoose.Schema.Types.ObjectId,
        required: true
    },

    reviewerRole: {
        type: String,
        enum: ["donor", "ngo"],
        required: true
    },

    stars: {
        type: Number,
        required: true,
        min: 1,
        max: 5
    },

    feedback: {
        type: String,
        trim: true,
        maxlength: 300,
        default: ""
    }

}, { timestamps: true });

// One rating per reviewer for each delivery
ratingSchema.index(
    { donation: 1, reviewer: 1, reviewerRole: 1 },
    { unique: true }
);

module.exports = mongoose.model("Rating", ratingSchema);