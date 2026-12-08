const express = require("express");
const router = express.Router();

const Notification = require("../models/notification");


// ======================================================
// GET DONOR NOTIFICATIONS
// ======================================================

router.get("/", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }


        const notifications =
            await Notification.find({
                user: req.user._id
            })
            .populate(
                "donation",
                "foodName quantity unit status"
            )
            .sort({
                createdAt: -1
            });


        res.json(notifications);


    } catch (err) {

        console.log(
            "Get Notifications Error:",
            err
        );

        res.status(500).json({
            message: "Failed to load notifications"
        });

    }

});


// ======================================================
// GET UNREAD NOTIFICATION COUNT
// ======================================================

router.get("/unread-count", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }


        const count =
            await Notification.countDocuments({
                user: req.user._id,
                isRead: false
            });


        res.json({
            count: count
        });


    } catch (err) {

        console.log(
            "Unread Count Error:",
            err
        );

        res.status(500).json({
            message: "Failed to get unread count"
        });

    }

});


// ======================================================
// MARK ONE NOTIFICATION AS READ
// ======================================================

router.put("/:id/read", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }


        const notification =
            await Notification.findOneAndUpdate(
                {
                    _id: req.params.id,
                    user: req.user._id
                },
                {
                    isRead: true
                },
                {
                    new: true
                }
            );


        if (!notification) {

            return res.status(404).json({
                message: "Notification not found"
            });

        }


        res.json({
            message: "Notification marked as read",
            notification: notification
        });


    } catch (err) {

        console.log(
            "Mark Notification Error:",
            err
        );

        res.status(500).json({
            message: "Failed to update notification"
        });

    }

});


// ======================================================
// MARK ALL NOTIFICATIONS AS READ
// ======================================================

router.put("/read-all", async (req, res) => {

    try {

        if (!req.isAuthenticated()) {

            return res.status(401).json({
                message: "Please login first"
            });

        }


        await Notification.updateMany(
            {
                user: req.user._id,
                isRead: false
            },
            {
                isRead: true
            }
        );


        res.json({
            message: "All notifications marked as read"
        });


    } catch (err) {

        console.log(
            "Mark All Notifications Error:",
            err
        );

        res.status(500).json({
            message: "Failed to update notifications"
        });

    }

});


module.exports = router;