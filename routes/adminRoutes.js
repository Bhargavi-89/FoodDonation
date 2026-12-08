const express = require("express");
const router = express.Router();

const NGO = require("../models/ngo");
const User = require("../models/user");

// ===============================
// Admin Middleware
// ===============================

function requireAdmin(req, res, next) {

    if (!req.isAuthenticated()) {
        return res.status(401).json({
            message: "Please login first"
        });
    }

    if (req.user.role !== "admin") {
        return res.status(403).json({
            message: "Admin access required"
        });
    }

    next();
}


// ===============================
// Get Pending NGOs
// ===============================

router.get("/ngos", requireAdmin, async (req, res) => {

    try {

        const ngos = await NGO.find({
            status: "pending"
        }).select("-password");

        res.json(ngos);

    } catch (err) {

        console.log("Get NGOs Error:", err);

        res.status(500).json({
            message: "Failed to load NGOs"
        });

    }

});


// ===============================
// Verify NGO
// ===============================

router.post("/ngo/verify/:id", requireAdmin, async (req, res) => {

    try {

        const ngo = await NGO.findByIdAndUpdate(
            req.params.id,
            {
                status: "verified",
                verifiedAt: new Date(),
                verificationRemarks:
                    req.body.remarks || "NGO verified by admin"
            },
            { new: true }
        ).select("-password");

        if (!ngo) {
            return res.status(404).json({
                message: "NGO not found"
            });
        }

        res.json({
            message: "NGO verified successfully",
            ngo
        });

    } catch (err) {

        console.log("Verify NGO Error:", err);

        res.status(500).json({
            message: "Failed to verify NGO"
        });

    }

});


// ===============================
// Reject NGO
// ===============================

router.post("/ngo/reject/:id", requireAdmin, async (req, res) => {

    try {

        const ngo = await NGO.findByIdAndUpdate(
            req.params.id,
            {
                status: "rejected",
                verificationRemarks:
                    req.body.remarks || "NGO rejected by admin"
            },
            { new: true }
        ).select("-password");

        if (!ngo) {
            return res.status(404).json({
                message: "NGO not found"
            });
        }

        res.json({
            message: "NGO rejected",
            ngo
        });

    } catch (err) {

        console.log("Reject NGO Error:", err);

        res.status(500).json({
            message: "Failed to reject NGO"
        });

    }

});


// =====================================================
// VOLUNTEER VERIFICATION
// =====================================================


// ===============================
// Get Pending Volunteers
// ===============================

router.get("/volunteers", requireAdmin, async (req, res) => {

    try {

        const volunteers = await User.find({
            role: "volunteer",
            status: "pending"
        }).select("-password");

        res.json(volunteers);

    } catch (err) {

        console.log("Get Volunteers Error:", err);

        res.status(500).json({
            message: "Failed to load volunteers"
        });

    }

});


// ===============================
// Verify Volunteer
// ===============================

router.post("/volunteer/verify/:id", requireAdmin, async (req, res) => {

    try {

        const volunteer = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "volunteer"
            },
            {
                status: "verified"
            },
            { new: true }
        ).select("-password");

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found"
            });
        }

        res.json({
            message: "Volunteer verified successfully",
            volunteer
        });

    } catch (err) {

        console.log("Verify Volunteer Error:", err);

        res.status(500).json({
            message: "Failed to verify volunteer"
        });

    }

});


// ===============================
// Reject Volunteer
// ===============================

router.post("/volunteer/reject/:id", requireAdmin, async (req, res) => {

    try {

        const volunteer = await User.findOneAndUpdate(
            {
                _id: req.params.id,
                role: "volunteer"
            },
            {
                status: "rejected"
            },
            { new: true }
        ).select("-password");

        if (!volunteer) {
            return res.status(404).json({
                message: "Volunteer not found"
            });
        }

        res.json({
            message: "Volunteer rejected successfully",
            volunteer
        });

    } catch (err) {

        console.log("Reject Volunteer Error:", err);

        res.status(500).json({
            message: "Failed to reject volunteer"
        });

    }

});


// ===============================
// Get All Users
// ===============================

// ===============================
// Get All Users
// ===============================

router.get("/users", requireAdmin, async (req, res) => {

    try {

        // Get donors and volunteers
        const users = await User.find({
            role: { $ne: "admin" }
        })
            .select("-password")
            .sort({ createdAt: -1 });


        // Get all NGOs
        const ngos = await NGO.find()
            .select("-password")
            .sort({ createdAt: -1 });


        // Add NGO records to the users list
        const ngoUsers = ngos.map(ngo => ({
            _id: ngo._id,
            name: ngo.name,
            email: ngo.email,
            phone: ngo.phone,
            role: "ngo",
            status: ngo.status,
            createdAt: ngo.createdAt
        }));


        // Combine users and NGOs
        const allUsers = [
            ...users,
            ...ngoUsers
        ];


        // Sort everything by registration date
        allUsers.sort(
            (a, b) =>
                new Date(b.createdAt) -
                new Date(a.createdAt)
        );


        res.json(allUsers);

    } catch (err) {

        console.log("Get Users Error:", err);

        res.status(500).json({
            message: "Failed to load users"
        });

    }

});

// =====================================================
// ADMIN REPORTS
// =====================================================

router.get("/reports", requireAdmin, async (req, res) => {

    try {

        const Donation = require("../models/donation");


        // ===============================
        // USER COUNTS
        // ===============================

        const totalDonors = await User.countDocuments({
            role: "donor"
        });

        const totalVolunteers = await User.countDocuments({
            role: "volunteer"
        });

        const verifiedVolunteers = await User.countDocuments({
            role: "volunteer",
            status: "verified"
        });


        // ===============================
        // NGO COUNTS
        // ===============================

        const totalNGOs = await NGO.countDocuments();

        const verifiedNGOs = await NGO.countDocuments({
            status: "verified"
        });

        const pendingNGOs = await NGO.countDocuments({
            status: "pending"
        });


        // ===============================
        // DONATION COUNTS
        // ===============================

        const totalDonations =
            await Donation.countDocuments();

        const pendingDonations =
            await Donation.countDocuments({
                status: "pending_ngo"
            });

        const acceptedDonations =
            await Donation.countDocuments({
                status: "ngo_accepted"
            });

        const assignedDonations =
            await Donation.countDocuments({
                status: "volunteer_assigned"
            });

        const pickedUpDonations =
            await Donation.countDocuments({
                status: "picked_up"
            });

        const deliveredDonations =
            await Donation.countDocuments({
                status: "delivered"
            });

        const rejectedDonations =
            await Donation.countDocuments({
                status: "ngo_rejected"
            });


        // ===============================
        // SEND REPORT
        // ===============================

        res.json({

            users: {
                donors: totalDonors,
                volunteers: totalVolunteers,
                verifiedVolunteers: verifiedVolunteers
            },

            ngos: {
                total: totalNGOs,
                verified: verifiedNGOs,
                pending: pendingNGOs
            },

            donations: {
                total: totalDonations,
                pending: pendingDonations,
                accepted: acceptedDonations,
                assigned: assignedDonations,
                pickedUp: pickedUpDonations,
                delivered: deliveredDonations,
                rejected: rejectedDonations
            }

        });


    } catch (err) {

        console.log(
            "Admin Reports Error:",
            err
        );

        res.status(500).json({
            message: "Failed to generate reports"
        });

    }

});

module.exports = router;