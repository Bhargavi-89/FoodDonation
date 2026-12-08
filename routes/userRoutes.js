const express = require("express");
const router = express.Router();

const User = require("../models/user");

// ===============================
// Get My Profile
// ===============================

router.get("/profile", async (req, res) => {

    try {

        console.log("Profile request received");
        console.log("Authenticated:", req.isAuthenticated());
        console.log("User:", req.user);

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        const user = await User.findById(req.user._id)
            .select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json(user);

    } catch (err) {

        console.log("Get Profile Error:", err);

        res.status(500).json({
            message: "Failed to load profile",
            error: err.message
        });

    }

});


// ===============================
// Update My Profile
// ===============================

router.put("/profile", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {
            return res.status(401).json({
                message: "Please login first"
            });
        }

        const { name, phone } = req.body;

        if (!name || !phone) {
            return res.status(400).json({
                message: "Name and phone are required"
            });
        }

        const user = await User.findByIdAndUpdate(
            req.user._id,
            {
                name: name.trim(),
                phone: phone.trim()
            },
            {
                new: true,
                runValidators: true
            }
        ).select("-password");

        if (!user) {
            return res.status(404).json({
                message: "User not found"
            });
        }

        res.json({
            message: "Profile updated successfully",
            user
        });

    } catch (err) {

        console.log("Update Profile Error:", err);

        res.status(500).json({
            message: "Failed to update profile",
            error: err.message
        });

    }

});


module.exports = router;