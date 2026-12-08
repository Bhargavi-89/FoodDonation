
const express = require("express");

const router = express.Router();
const upload = require("../config/multer");

const NGO = require("../models/ngo");
const FoodRequest = require("../models/foodRequest");
const Donation = require("../models/donation");



// =====================================================
// GET ONLY VERIFIED NGOs
// Used by Donor - Verified NGOs page
// =====================================================

router.get("/verified", async (req, res) => {

    try {

        const ngos = await NGO.find({
            status: "verified"
        }).select("-password");

        res.json(ngos);

    } catch (err) {

        console.log("Get Verified NGOs Error:", err);

        res.status(500).json({
            message: "Failed to load verified NGOs"
        });

    }

});



// =====================================================
// GET LOGGED-IN NGO PROFILE
// Used by NGO - Organization Details
// =====================================================

router.get("/profile", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "ngo") {

            return res.status(403).json({
                message: "Only NGOs can access this profile"
            });

        }

        const ngo = await NGO.findById(req.user._id)
            .select("-password");

        if (!ngo) {

            return res.status(404).json({
                message: "NGO profile not found"
            });

        }

        res.json(ngo);

    } catch (err) {

        console.log("Get NGO Profile Error:", err);

        res.status(500).json({
            message: "Failed to load NGO profile"
        });

    }

});



// =====================================================
// UPDATE LOGGED-IN NGO PROFILE
// Used by NGO - Organization Details
// Supports NGO profile image upload
// =====================================================

router.put("/profile", upload.single("profileImage"), async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "ngo") {

            return res.status(403).json({
                message: "Only NGOs can update this profile"
            });

        }

        const {
            phone,
            capacity,
            operatingArea,
            address,
            description
        } = req.body;

        const ngo = await NGO.findById(req.user._id);

        if (!ngo) {

            return res.status(404).json({
                message: "NGO profile not found"
            });

        }

        if (phone !== undefined) {
            ngo.phone = phone;
        }

        if (capacity !== undefined) {

            const newCapacity = Number(capacity);

            if (!Number.isFinite(newCapacity) || newCapacity < 0) {

                return res.status(400).json({
                    message: "Please enter a valid capacity"
                });

            }

            ngo.capacity = newCapacity;

        }

        if (operatingArea !== undefined) {
            ngo.operatingArea = operatingArea;
        }

        if (address !== undefined) {
            ngo.address = address;
        }

        if (description !== undefined) {
            ngo.description = description;
        }

        if (req.file) {

            ngo.profileImage = "/uploads/" + req.file.filename;

        }

        await ngo.save();

        const updatedNGO = await NGO.findById(ngo._id)
            .select("-password");

        res.json({

            message: "Organization details updated successfully",

            ngo: updatedNGO

        });

    } catch (err) {

        console.log("Update NGO Profile Error:", err);

        res.status(500).json({
            message: "Failed to update organization details"
        });

    }

});



// =====================================================
// CREATE FOOD REQUEST
// NGO creates a new food request
// =====================================================

router.post("/food-requests", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "ngo") {

            return res.status(403).json({
                message: "Only NGOs can create food requests"
            });

        }

        const {
            foodName,
            quantity,
            unit,
            requiredDate,
            description,
            isTestData,
            peopleToFeed
        } = req.body;

        const foodQuantity = Number(quantity);
        const people = Number(peopleToFeed);
        const date = new Date(requiredDate);

        if (
            !foodName ||
            !foodName.trim() ||
            !Number.isFinite(foodQuantity) ||
            foodQuantity <= 0 ||
            !requiredDate ||
            isNaN(date.getTime()) ||
            peopleToFeed === undefined ||
            peopleToFeed === null ||
            String(peopleToFeed).trim() === "" ||
            !Number.isInteger(people) ||
            people < 1
        ) {

            return res.status(400).json({
                message: "Please enter valid food details, required date and number of people to feed."
            });

        }

        const foodRequest = await FoodRequest.create({

            ngo: req.user._id,

            foodName: foodName.trim(),

            quantity: foodQuantity,

            peopleToFeed: people,

            unit: unit || "kg",

            requiredDate: date,

            description: description || "",

            status: "pending",

            isTestData: isTestData === true || isTestData === "true"

        });

        res.status(201).json({

            message: "Food request created successfully",

            foodRequest

        });

    } catch (err) {

        console.log("Create Food Request Error:", err);

        res.status(500).json({

            message: "Failed to create food request"

        });

    }

});



// =====================================================
// GET MY FOOD REQUESTS
// NGO sees its own requests
// =====================================================

router.get("/food-requests", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "ngo") {

            return res.status(403).json({
                message: "Only NGOs can view food requests"
            });

        }

        const requests = await FoodRequest.find({

            ngo: req.user._id

        })
        .sort({
            createdAt: -1
        });

        res.json(requests);

    } catch (err) {

        console.log("Get Food Requests Error:", err);

        res.status(500).json({

            message: "Failed to load food requests"

        });

    }

});



// =====================================================
// RECORD FULFILLED FOOD REQUEST
// =====================================================

router.put("/food-requests/:id/fulfill", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "ngo") {

            return res.status(403).json({
                message: "Only NGOs can fulfill food requests"
            });

        }

        const { fulfilledQuantity } = req.body;

        const actualQuantity = Number(fulfilledQuantity);

        if (
            fulfilledQuantity === undefined ||
            fulfilledQuantity === null ||
            String(fulfilledQuantity).trim() === "" ||
            !Number.isFinite(actualQuantity) ||
            actualQuantity < 0
        ) {

            return res.status(400).json({
                message: "Enter a valid fulfilled quantity"
            });

        }

        const foodRequest = await FoodRequest.findOne({

            _id: req.params.id,

            ngo: req.user._id,

            status: "pending",

            isTestData: { $ne: true }

        });

        if (!foodRequest) {

            return res.status(404).json({
                message: "Pending food request not found"
            });

        }

        foodRequest.fulfilledQuantity = actualQuantity;

        foodRequest.fulfilledAt = new Date();

        foodRequest.status = "fulfilled";

        await foodRequest.save();

        res.json({

            message: "Food request marked as fulfilled",

            foodRequest

        });

    } catch (err) {

        console.log("Fulfill Food Request Error:", err);

        res.status(500).json({
            message: "Failed to record fulfilled quantity"
        });

    }

});




// =====================================================
// CANCEL FOOD REQUEST
// NGO can cancel its own pending request
// =====================================================

router.put(
    "/food-requests/:id/cancel",
    async (req, res) => {

        try {

            if (!req.isAuthenticated()) {

                return res.status(401).json({
                    message: "Please login first"
                });

            }

            if (req.user.role !== "ngo") {

                return res.status(403).json({
                    message: "Only NGOs can cancel food requests"
                });

            }

            const foodRequest = await FoodRequest.findOneAndUpdate(

                {

                    _id: req.params.id,

                    ngo: req.user._id,

                    status: "pending"

                },

                {

                    status: "cancelled"

                },

                {

                    new: true

                }

            );

            if (!foodRequest) {

                return res.status(404).json({
                    message: "Food request not found or cannot be cancelled"
                });

            }

            res.json({

                message: "Food request cancelled successfully",

                foodRequest

            });

        } catch (err) {

            console.log("Cancel Food Request Error:", err);

            res.status(500).json({

                message: "Failed to cancel food request"

            });

        }

    }

);



// =====================================================
// GET NGO VOLUNTEERS
// Shows volunteers assigned to this NGO's donations
// =====================================================

router.get("/volunteers", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "ngo") {

            return res.status(403).json({
                message: "Only NGOs can view volunteers"
            });

        }

        const donations = await Donation.find({

            ngo: req.user._id,

            volunteer: {
                $ne: null
            }

        })
        .populate(
            "volunteer",
            "name email phone status"
        )
        .sort({
            updatedAt: -1
        });

        res.json(donations);

    } catch (err) {

        console.log("Get NGO Volunteers Error:", err);

        res.status(500).json({

            message: "Failed to load volunteers"

        });

    }

});



// =====================================================
// RECOMMEND VERIFIED NGOs
// Used by Donor - Automatic NGO Recommendation
// =====================================================

router.get("/recommend", async (req, res) => {

    try {

        const {
            estimatedMeals,
            pickupAddress
        } = req.query;

        // REQUIRED PEOPLE

        const requiredPeople = Number(estimatedMeals) || 0;

        // GET ONLY VERIFIED NGOs

        const ngos = await NGO.find({

            status: "verified"

        }).select("-password");

        // CALCULATE RECOMMENDATIONS

        const recommendations = ngos.map(ngo => {

            let score = 0;

            // NGO CAPACITY

            const capacity = Number(ngo.capacity) || 0;

            // 1. CAPACITY MATCH
            // Maximum: 50 points

            if (
                requiredPeople > 0 &&
                capacity >= requiredPeople
            ) {

                score += 50;

            }

            else if (
                requiredPeople > 0 &&
                capacity >= requiredPeople * 0.75
            ) {

                score += 30;

            }

            else if (
                requiredPeople > 0 &&
                capacity >= requiredPeople * 0.50
            ) {

                score += 20;

            }

            // 2. LOCATION MATCH
            // Maximum: 30 points

            let locationMatch = false;

            if (
                pickupAddress &&
                ngo.operatingArea
            ) {

                const pickup = pickupAddress.toLowerCase().trim();

                const area = ngo.operatingArea.toLowerCase().trim();

                if (pickup.includes(area)) {

                    score += 30;

                    locationMatch = true;

                }

            }

            // 3. CAPACITY STATUS

            let capacityStatus = "Insufficient";

            if (
                requiredPeople > 0 &&
                capacity >= requiredPeople
            ) {

                capacityStatus = "Sufficient";

            }

            else if (
                requiredPeople > 0 &&
                capacity >= requiredPeople * 0.50
            ) {

                capacityStatus = "Partially Suitable";

            }

            // RETURN NGO INFORMATION

            return {

                _id: ngo._id,

                name: ngo.name,

                email: ngo.email,

                phone: ngo.phone,

                address: ngo.address,

                operatingArea: ngo.operatingArea,

                capacity: ngo.capacity,

                profileImage: ngo.profileImage || "/images/default-ngo.png",

                requiredPeople: requiredPeople,

                score: score,

                capacityStatus: capacityStatus,

                locationMatch: locationMatch

            };

        });

        // SORT BY HIGHEST SCORE

        recommendations.sort(
            (a, b) => b.score - a.score
        );

        // SEND RESPONSE

        res.json(recommendations);

    } catch (err) {

        console.log("NGO Recommendation Error:", err);

        res.status(500).json({

            message: "Failed to recommend NGOs"

        });

    }

});



// =====================================================
// GET FOOD REQUESTS FOR DONORS
// =====================================================

router.get("/donor-food-requests", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }

        if (req.user.role !== "donor") {

            return res.status(403).json({
                message: "Only donors can view these requests"
            });

        }

        const verifiedNGOs = await NGO.find({

            status: "verified"

        }).select("_id");

        const ngoIds = verifiedNGOs.map(ngo => ngo._id);

        const requests = await FoodRequest.find({

            ngo: { $in: ngoIds },

            status: "pending",

            isTestData: { $ne: true },

            requiredDate: {
                $gte: new Date(new Date().setHours(0, 0, 0, 0))
            }

        })
        .populate(
            "ngo",
            "name operatingArea profileImage address phone capacity"
        )
        .sort({
            requiredDate: 1
        });

        res.json(requests);

    } catch (err) {

        console.error("Donor Food Requests Error:", err);

        res.status(500).json({

            message: "Failed to load food requests"

        });

    }

});



module.exports = router;
