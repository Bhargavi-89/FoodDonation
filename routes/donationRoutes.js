const express = require("express");
const router = express.Router();

const Donation = require("../models/donation");
const NGO = require("../models/ngo");
const Notification = require("../models/notification");
const FoodRequest = require("../models/foodRequest");
const Rating = require("../models/ratings");



// =====================================================
// 1. CREATE FOOD DONATION - DONOR
// =====================================================

router.post("/", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "donor") {
            return res.status(403).json({
                message: "Only donors can donate food"
            });
        }
        const {
    ngo,
    foodName,
    quantity,
    unit,
    estimatedMeals,
    description,
    pickupAddress,
    expiryTime,
    requestId
} = req.body;

        if (
            !ngo ||
            !foodName ||
            !quantity ||
            !pickupAddress ||
            !expiryTime
        ) {
            return res.status(400).json({
                message: "Please fill all required fields"
            });
        }


        // Check selected NGO is verified

        const selectedNGO = await NGO.findOne({
            _id: ngo,
            status: "verified"
        });


        if (!selectedNGO) {
            return res.status(400).json({
                message: "Selected NGO is not verified"
            });
        }


        // NGO address becomes delivery address

        if (!selectedNGO.address) {
            return res.status(400).json({
                message: "Selected NGO does not have a delivery address"
            });
        }


        // Create donation

        const donation = await Donation.create({

            donor: req.user._id,

            ngo: selectedNGO._id,


    requestId: requestId || null,

            foodName,

            quantity: Number(quantity),

            unit: unit || "meals",

            estimatedMeals: Number(estimatedMeals) || 0,

            description: description || "",

            pickupAddress,

            deliveryAddress: selectedNGO.address,

            expiryTime,

            status: "pending_ngo",

            volunteer: null

        });


        res.json({
            message: "Food donation submitted successfully",
            donation
        });


    } catch (err) {

        console.log("Donation Error:", err);

        res.status(500).json({
            message: "Failed to create donation"
        });

    }

});


// =====================================================
// GET MY DONATIONS - DONOR
// =====================================================

router.get("/my-donations", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "donor") {
            return res.status(403).json({
                message: "Only donors can view their donations"
            });
        }


        const donations = await Donation.find({
            donor: req.user._id
        })
        .populate("ngo", "name email phone address")
        .populate("volunteer", "name email phone")
        .select("-__v")
        .sort({ createdAt: -1 });


        res.json(donations);


    } catch (err) {

        console.log("My Donations Error:", err);

        res.status(500).json({
            message: "Failed to load donations"
        });

    }

});


// =====================================================
// 2. GET PENDING DONATIONS - NGO
// =====================================================

router.get("/ngo/pending", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can view donations"
            });
        }


        const donations = await Donation.find({
            ngo: req.user._id,
            status: "pending_ngo"
        })
        .populate("donor", "name email phone")
        .select("-__v");


        res.json(donations);


    } catch (err) {

        console.log("NGO Donations Error:", err);

        res.status(500).json({
            message: "Failed to load donations"
        });

    }

});

// GET COMPLETED DONATIONS FOR NGO VOLUNTEER RATINGS
router.get("/ngo/completed", async (req, res) => {
    try {
        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can view completed donations"
            });
        }

        const donations = await Donation.find({
            ngo: req.user._id,
            status: "delivered",
            volunteer: { $ne: null }
        })
        .populate("donor", "name email")
        .populate("volunteer", "name email")
        .select("-__v");

        res.json(donations);

    } catch (err) {
        console.log("NGO Completed Donations Error:", err);

        res.status(500).json({
            message: "Failed to load completed donations"
        });
    }
});


// =====================================================
// 3. NGO ACCEPTS DONATION
// =====================================================

router.post("/ngo/accept/:id", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can accept donations"
            });
        }


        // Find the pending donation

        const existingDonation = await Donation.findOne({
            _id: req.params.id,
            ngo: req.user._id,
            status: "pending_ngo"
        });


        if (!existingDonation) {
            return res.status(404).json({
                message: "Donation not found or already processed"
            });
        }


        // =================================================
        // CALCULATE DYNAMIC PRIORITY SCORE
        // =================================================

        let priorityScore = 0;


        // 1. EXPIRY URGENCY - Maximum 50 points

        const currentTime = new Date();

        const expiryTime =
            new Date(existingDonation.expiryTime);

        const hoursRemaining =
            (expiryTime - currentTime) /
            (1000 * 60 * 60);


        if (hoursRemaining <= 2) {

            priorityScore += 50;

        } else if (hoursRemaining <= 6) {

            priorityScore += 40;

        } else if (hoursRemaining <= 12) {

            priorityScore += 30;

        } else if (hoursRemaining <= 24) {

            priorityScore += 20;

        } else {

            priorityScore += 10;

        }


        // 2. ESTIMATED MEALS - Maximum 30 points

        const meals =
            Number(existingDonation.estimatedMeals) || 0;


        if (meals >= 100) {

            priorityScore += 30;

        } else if (meals >= 50) {

            priorityScore += 25;

        } else if (meals >= 20) {

            priorityScore += 20;

        } else if (meals >= 10) {

            priorityScore += 15;

        } else {

            priorityScore += 10;

        }


        // 3. DONATION AGE - Maximum 20 points

        const donationAgeHours =
            (currentTime - existingDonation.createdAt) /
            (1000 * 60 * 60);


        if (donationAgeHours >= 24) {

            priorityScore += 20;

        } else if (donationAgeHours >= 12) {

            priorityScore += 15;

        } else if (donationAgeHours >= 6) {

            priorityScore += 10;

        } else {

            priorityScore += 5;

        }


        // Determine priority level

        let priorityLevel = "Low";


        if (priorityScore >= 70) {

            priorityLevel = "High";

        } else if (priorityScore >= 40) {

            priorityLevel = "Medium";

        }


        // =================================================
        // ACCEPT DONATION + SAVE PRIORITY
        // =================================================

        const donation = await Donation.findOneAndUpdate(

            {
                _id: req.params.id,
                ngo: req.user._id,
                status: "pending_ngo"
            },

            {
                status: "ngo_accepted",

                priorityScore: priorityScore,

                priorityLevel: priorityLevel
            },

            {
                new: true
            }

        );


        if (!donation) {
            return res.status(404).json({
                message: "Donation not found or already processed"
            });
        }


        // =================================================
        // CREATE NOTIFICATION FOR DONOR
        // =================================================

        const newNotification =
            await Notification.create({

                user: donation.donor,

                donation: donation._id,

                title: "Donation Accepted",

                message:
                    "Your food donation has been accepted by the NGO.",

                type: "accepted"

            });


        console.log(
            "Donation Priority:",
            priorityScore,
            priorityLevel
        );


        console.log(
            "NOTIFICATION CREATED:",
            newNotification
        );


        res.json({

            message: "Donation accepted successfully",

            donation

        });


    } catch (err) {

        console.log("NGO Accept Error:", err);

        res.status(500).json({

            message: "Failed to accept donation"

        });

    }

});


// =====================================================
// 4. NGO REJECTS DONATION
// =====================================================

router.post("/ngo/reject/:id", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "ngo") {
            return res.status(403).json({
                message: "Only NGOs can reject donations"
            });
        }


        const donation = await Donation.findOneAndUpdate(

            {
                _id: req.params.id,
                ngo: req.user._id,
                status: "pending_ngo"
            },

            {
                status: "ngo_rejected"
            },

            {
                new: true
            }

        );


        if (!donation) {
            return res.status(404).json({
                message: "Donation not found or already processed"
            });
        }


        // Create notification for donor

        const newNotification =
            await Notification.create({

                user: donation.donor,

                donation: donation._id,

                title: "Donation Rejected",

                message:
                    "Your food donation has been rejected by the NGO.",

                type: "rejected"

            });


        console.log(
            "NOTIFICATION CREATED:",
            newNotification
        );


        res.json({

            message: "Donation rejected",

            donation

        });


    } catch (err) {

        console.log("NGO Reject Error:", err);

        res.status(500).json({

            message: "Failed to reject donation"

        });

    }

});


// =====================================================
// 5. GET AVAILABLE TASKS - VOLUNTEER
// =====================================================

router.get("/volunteer/available", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "volunteer") {
            return res.status(403).json({
                message: "Only volunteers can view tasks"
            });
        }


        const donations = await Donation.find({

            status: "ngo_accepted",

            volunteer: null

        })
        .populate("donor", "name phone")
        .populate("ngo", "name phone address")
        .select("-__v");


        res.json(donations);


    } catch (err) {

        console.log("Available Tasks Error:", err);

        res.status(500).json({

            message: "Failed to load available tasks"

        });

    }

});


// =====================================================
// 6. VOLUNTEER ACCEPTS TASK
// =====================================================

router.post("/volunteer/accept/:id", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "volunteer") {
            return res.status(403).json({
                message: "Only volunteers can accept tasks"
            });
        }


        // Check volunteer verification

        if (req.user.status !== "verified") {
            return res.status(403).json({
                message:
                    "Your volunteer account is not verified by admin"
            });
        }


        // Atomic assignment

        const donation = await Donation.findOneAndUpdate(

            {
                _id: req.params.id,

                status: "ngo_accepted",

                volunteer: null

            },

            {
                volunteer: req.user._id,

                status: "volunteer_assigned"

            },

            {
                new: true
            }

        );


        if (!donation) {
            return res.status(409).json({

                message:
                    "This task has already been accepted by another volunteer"

            });
        }


        // Create notification for donor

        const newNotification =
            await Notification.create({

                user: donation.donor,

                donation: donation._id,

                title: "Volunteer Assigned",

                message:
                    "A volunteer has been assigned to deliver your food donation.",

                type: "assigned"

            });


        console.log(
            "NOTIFICATION CREATED:",
            newNotification
        );


        res.json({

            message: "Task accepted successfully",

            donation

        });


    } catch (err) {

        console.log("Volunteer Accept Error:", err);

        res.status(500).json({

            message: "Failed to accept task"

        });

    }

});


// =====================================================
// 7. GET MY ASSIGNMENTS - VOLUNTEER
// =====================================================

router.get("/volunteer/my-assignments", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "volunteer") {
            return res.status(403).json({
                message: "Only volunteers can view assignments"
            });
        }


        const donations = await Donation.find({

            volunteer: req.user._id,

            status: {
                $in: [
                    "volunteer_assigned",
                    "picked_up",
                    "delivered"
                ]
            }

        })
        .populate("donor", "name email phone")
        .populate("ngo", "name email phone address")
        .select("-__v");


        res.json(donations);


    } catch (err) {

        console.log("My Assignments Error:", err);

        res.status(500).json({

            message: "Failed to load assignments"

        });

    }

});


// =====================================================
// 8. GET DELIVERY HISTORY - VOLUNTEER
// =====================================================

router.get("/volunteer/delivery-history", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "volunteer") {
            return res.status(403).json({
                message:
                    "Only volunteers can view delivery history"
            });
        }


        const deliveries = await Donation.find({

            volunteer: req.user._id,

            status: "delivered"

        })
        .populate("donor", "name email phone")
        .populate("ngo", "name email phone address")
        .select("-__v")
        .sort({ updatedAt: -1 });


        res.json(deliveries);


    } catch (err) {

        console.log("Delivery History Error:", err);

        res.status(500).json({

            message: "Failed to load delivery history"

        });

    }

});


// =====================================================
// 9. MARK FOOD AS PICKED UP - VOLUNTEER
// =====================================================

router.post("/volunteer/pickup/:id", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        if (req.user.role !== "volunteer") {
            return res.status(403).json({
                message:
                    "Only volunteers can update delivery status"
            });
        }


        const donation = await Donation.findOneAndUpdate(

            {
                _id: req.params.id,

                volunteer: req.user._id,

                status: "volunteer_assigned"

            },

            {
                status: "picked_up"
            },

            {
                new: true
            }

        );


        if (!donation) {
            return res.status(404).json({

                message:
                    "Assignment not found or already picked up"

            });
        }


        // Create notification for donor

        const newNotification =
            await Notification.create({

                user: donation.donor,

                donation: donation._id,

                title: "Food Picked Up",

                message:
                    "The volunteer has picked up your food donation.",

                type: "picked_up"

            });


        console.log(
            "NOTIFICATION CREATED:",
            newNotification
        );


        res.json({

            message:
                "Food marked as picked up successfully",

            donation

        });


    } catch (err) {

        console.log("Pickup Error:", err);

        res.status(500).json({

            message:
                "Failed to update pickup status"

        });

    }

});


// =====================================================
// 10. MARK FOOD AS DELIVERED - VOLUNTEER
// =====================================================


router.post("/volunteer/deliver/:id", async (req, res) => {
    try {
        // 1. Check login
        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        // 2. Check volunteer role
        if (req.user.role !== "volunteer") {
            return res.status(403).json({
                message: "Only volunteers can update delivery status"
            });
        }

        // 3. Mark donation as delivered
        const donation = await Donation.findOneAndUpdate(
            {
                _id: req.params.id,
                volunteer: req.user._id,
                status: "picked_up"
            },
            {
                $set: {
                    status: "delivered"
                }
            },
            {
                new: true
            }
        );

        if (!donation) {
            return res.status(404).json({
                message:
                    "Assignment not found or food has not been picked up"
            });
        }

        // 4. Update the linked NGO food request
        if (donation.requestId) {
            const foodRequest = await FoodRequest.findOne({
                _id: donation.requestId,
                ngo: donation.ngo,
                status: {
                    $in: ["pending", "partially_fulfilled"]
                }
            });

            if (foodRequest) {
                // Ensure the units match
                const requestUnit =
                    String(foodRequest.unit || "").toLowerCase();

                const donationUnit =
                    String(donation.unit || "").toLowerCase();

                if (requestUnit !== donationUnit) {
                    console.error(
                        "Food request and donation units do not match:",
                        requestUnit,
                        donationUnit
                    );

                    return res.status(400).json({
                        message:
                            "Donation delivered, but food request was not updated because the units do not match."
                    });
                }

                // Calculate total quantity fulfilled
                const previousQuantity =
                    Number(foodRequest.fulfilledQuantity) || 0;

                const deliveredQuantity =
                    Number(donation.quantity) || 0;

                const totalFulfilled =
                    previousQuantity + deliveredQuantity;

                // Do not count more than the requested quantity
                foodRequest.fulfilledQuantity = Math.min(
                    totalFulfilled,
                    Number(foodRequest.quantity)
                );

                // Update request status
                if (totalFulfilled >= Number(foodRequest.quantity)) {
                    foodRequest.status = "fulfilled";
                    foodRequest.fulfilledAt = new Date();
                } else {
                    foodRequest.status = "partially_fulfilled";
                    foodRequest.fulfilledAt = null;
                }

                await foodRequest.save();

                console.log("Food request updated:", {
                    requestId: foodRequest._id,
                    requestedQuantity: foodRequest.quantity,
                    fulfilledQuantity: foodRequest.fulfilledQuantity,
                    remainingQuantity: Math.max(
                        0,
                        Number(foodRequest.quantity) -
                        Number(foodRequest.fulfilledQuantity)
                    ),
                    status: foodRequest.status
                });
            }
        }

        // 5. Notify the donor
        await Notification.create({
            user: donation.donor,
            donation: donation._id,
            title: "Food Delivered",
            message:
                "Your food donation has been successfully delivered to the NGO.",
            type: "delivered"
        });

        // 6. Send success response
        return res.json({
            message: "Food delivered successfully",
            donation
        });

    } catch (err) {
        console.error("Delivery Error:", err);

        return res.status(500).json({
            message: "Failed to update delivery status"
        });
    }
});



// =====================================================
// 11. GET ALL DONATIONS - ADMIN
// =====================================================

router.get("/admin/all", async (req, res) => {

    try {

        // Check login

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }


        // Check admin

        if (req.user.role !== "admin") {
            return res.status(403).json({
                message: "Admin access required"
            });
        }


        const donations = await Donation.find()

            .populate(
                "donor",
                "name email phone"
            )

            .populate(
                "ngo",
                "name email phone address"
            )

            .populate(
                "volunteer",
                "name email phone"
            )

            .select("-__v")

            .sort({
                createdAt: -1
            });


        res.json(donations);


    } catch (err) {

        console.log(
            "Admin Donations Error:",
            err
        );

        res.status(500).json({

            message:
                "Failed to load donations"

        });

    }

});

// =====================================================
// 12. SUBMIT VOLUNTEER RATING - DONOR / NGO
// =====================================================

router.post("/rate-volunteer/:id", async (req, res) => {
    try {
        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        const { stars, feedback } = req.body;
        const ratingValue = Number(stars);

        if (!["donor", "ngo"].includes(req.user.role)) {
            return res.status(403).json({
                message: "Only donors and NGOs can rate volunteers"
            });
        }

        if (!Number.isInteger(ratingValue) ||
            ratingValue < 1 || ratingValue > 5) {
            return res.status(400).json({
                message: "Please select a rating between 1 and 5"
            });
        }

        const donation = await Donation.findOne({
            _id: req.params.id,
            status: "delivered"
        });

        if (!donation) {
            return res.status(404).json({
                message: "Completed delivery not found"
            });
        }

        // Check whether the logged-in user belongs to this delivery
        const isDonor =
            req.user.role === "donor" &&
            donation.donor.toString() === req.user._id.toString();

        const isNGO =
            req.user.role === "ngo" &&
            donation.ngo.toString() === req.user._id.toString();

        if (!isDonor && !isNGO) {
            return res.status(403).json({
                message: "You are not authorized to rate this delivery"
            });
        }

        if (!donation.volunteer) {
            return res.status(400).json({
                message: "No volunteer is assigned to this delivery"
            });
        }

        const rating = await Rating.create({
            donation: donation._id,
            volunteer: donation.volunteer,
            reviewer: req.user._id,
            reviewerRole: req.user.role,
            stars: ratingValue,
            feedback: String(feedback || "").trim()
        });

        return res.status(201).json({
            message: "Volunteer rating submitted successfully",
            rating
        });

    } catch (err) {
        if (err.code === 11000) {
            return res.status(409).json({
                message: "You have already rated this delivery"
            });
        }

        console.error("Rating Error:", err);

        return res.status(500).json({
            message: "Failed to submit rating"
        });
    }
});

// =====================================================
// 13. GET VOLUNTEER AVERAGE RATING
// =====================================================

router.get("/volunteer-rating/:id", async (req, res) => {
    try {
        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        const result = await Rating.aggregate([
            {
                $match: {
                    volunteer: new (require("mongoose").Types.ObjectId)(
                        req.params.id
                    )
                }
            },
            {
                $group: {
                    _id: "$volunteer",
                    averageRating: { $avg: "$stars" },
                    totalRatings: { $sum: 1 }
                }
            }
        ]);

        return res.json({
            averageRating: result.length
                ? Number(result[0].averageRating.toFixed(1))
                : 0,
            totalRatings: result.length
                ? result[0].totalRatings
                : 0
        });

    } catch (err) {
        console.error("Average Rating Error:", err);

        return res.status(500).json({
            message: "Failed to calculate volunteer rating"
        });
    }
});

module.exports = router;