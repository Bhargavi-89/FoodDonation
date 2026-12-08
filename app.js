
require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const session = require("express-session");
const MongoStore = require("connect-mongo").default;
const bcrypt = require("bcryptjs");
const axios = require("axios");

const passport = require("./passport");
const ML_SERVICE_URL = "http://127.0.0.1:5001";
const NGO_FORECAST_URL = "http://127.0.0.1:5003";

const User = require("./models/user");
const NGO = require("./models/ngo");
const FoodRequest = require("./models/foodRequest");

// Admin Routes
const adminRoutes = require("./routes/adminRoutes");
const ngoRoutes = require("./routes/ngoRoutes");
const donationRoutes = require("./routes/donationRoutes");
const userRoutes = require("./routes/userRoutes");
const notificationRoutes = require("./routes/notificationRoutes");

const app = express();


// ===============================
// MongoDB Connection
// ===============================

mongoose
    .connect(
        process.env.MONGO_URI ||
        "mongodb://127.0.0.1:27017/majorProject"
    )
    .then(() => console.log("MongoDB connected"))
    .catch((err) => console.log("MongoDB Error:", err));


// ===============================
// EJS
// ===============================

app.set("view engine", "ejs");


// ===============================
// Middleware
// ===============================

app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(express.static("public"));


// ===============================
// Session
// ===============================

app.use(
    session({
        secret:
            process.env.SESSION_SECRET ||
            "major-project-secret",

        resave: false,

        saveUninitialized: false,

        store: MongoStore.create({
            mongoUrl:
                process.env.MONGO_URI ||
                "mongodb://127.0.0.1:27017/majorProject"
        })
    })
);


// ===============================
// Passport
// ===============================

app.use(passport.initialize());
app.use(passport.session());


// ===============================
// Admin API Routes
// ===============================

app.use("/api/admin", adminRoutes);

// ngo API Routes
app.use("/api/ngos", ngoRoutes);

app.use("/api/donations", donationRoutes);

app.use("/api/user", userRoutes);
app.use("/api/notifications", notificationRoutes);
// ===============================
// Home
// ===============================

app.get("/", (req, res) => {
    res.redirect("/login");
});


// ===============================
// Registration Page
// ===============================

app.get("/register", (req, res) => {

    res.render("user/sign", {
        message: ""
    });

});


// ===============================
// Registration
// ===============================

app.post("/register", async (req, res) => {

    try {

        const {
            name,
            email,
            phone,
            password,
            role,

            // NGO Details
            address,
            registrationNumber,
            description,
            capacity,
            operatingArea

        } = req.body;


        // ===============================
        // Required Fields
        // ===============================

        if (!name || !email || !phone || !password || !role) {

            return res.render("user/sign", {
                message: "All fields are required"
            });

        }


        // ===============================
        // Admin Cannot Register
        // ===============================

        if (!["donor", "ngo", "volunteer"].includes(role)) {

            return res.render("user/sign", {
                message: "Invalid registration role"
            });

        }


        // ===============================
        // Hash Password
        // ===============================

        const hashedPassword =
            await bcrypt.hash(password, 10);


        // ===============================
        // NGO Registration
        // ===============================

        if (role === "ngo") {

            const existingNGO =
                await NGO.findOne({ email });

            if (existingNGO) {

                return res.render("user/sign", {
                    message: "NGO already registered"
                });

            }


            // Validate NGO Details
            if (
                !address ||
                !registrationNumber ||
                !description ||
                !capacity ||
                !operatingArea
            ) {

                return res.render("user/sign", {
                    message:
                        "Please provide all NGO verification details"
                });

            }


            // ===============================
            // Verification Score
            // ===============================

            let verificationScore = 0;


            // NGO Name - 10
            if (name.trim().length >= 3) {
                verificationScore += 10;
            }


            // Registration Number - 25
            if (registrationNumber.trim().length >= 3) {
                verificationScore += 25;
            }


            // Address - 15
            if (address.trim().length >= 10) {
                verificationScore += 15;
            }


            // Phone - 10
            if (/^[0-9]{10}$/.test(phone)) {
                verificationScore += 10;
            }


            // Email - 10
            if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    verificationScore += 10;
}
            // Description - 10
            if (description.trim().length >= 20) {
                verificationScore += 10;
            }


            // Food Capacity - 10
            if (Number(capacity) > 0) {
                verificationScore += 10;
            }


            // Operating Area - 10
            if (operatingArea.trim().length >= 3) {
                verificationScore += 10;
            }


            // ===============================
            // Create NGO
            // ===============================

            await NGO.create({

                name,
                email,
                phone,
                password: hashedPassword,

                role: "ngo",

                status: "pending",

                address,
                registrationNumber,
                description,

                capacity: Number(capacity),

                operatingArea,

                verificationScore,

                verificationRemarks: "",

                verifiedAt: null

            });

        }


        // ===============================
        // Donor / Volunteer Registration
        // ===============================

        else {

            const existingUser =
                await User.findOne({ email });

            if (existingUser) {

                return res.render("user/sign", {
                    message: "Email already registered"
                });

            }


            await User.create({

                name,
                email,
                phone,
                password: hashedPassword,

                role,

                status:
                    role === "donor"
                        ? "verified"
                        : "pending"

            });

        }


        // ===============================
        // Registration Successful
        // ===============================

        res.redirect("/login");


    } catch (err) {

        console.log(
            "Registration Error:",
            err
        );

        res.render("user/sign", {
            message: "Registration failed"
        });

    }

});



app.post("/api/demand-prediction", async (req, res) => {
    try {
        const { foodName, unit, requiredDate, peopleToFeed } = req.body;
        if (
    !foodName ||
    !unit ||
    !requiredDate ||
    !Number.isInteger(Number(peopleToFeed)) ||
    Number(peopleToFeed) < 1
) {
    return res.status(400).json({
        error: "Food name, unit, required date and a valid number of people to feed are required"
    });
}

        if (!req.isAuthenticated() || req.user.role !== "ngo") {
            return res.status(401).json({
                error: "Please log in as an NGO"
            });
        }

        const ngo = await NGO.findById(req.user._id);

        if (!ngo) {
            return res.status(404).json({
                error: "NGO profile not found"
            });
        }

        const response = await fetch(
            `${ML_SERVICE_URL}/predict`,
            {
                method: "POST",
                headers: {
                    "Content-Type": "application/json"
                },
                body: JSON.stringify({
                    foodName,
                    unit,
                    requiredDate
                }),
                signal: AbortSignal.timeout(5000)
            }
        );

        const result = await response.json();

        if (!response.ok) {
            return res.status(response.status).json(result);
        }

        // Initial serving assumptions; these are estimates, not validated nutrition data.
        const servings = {
    rice: { kg: 0.15, packets: 1, meals: 1 },
    wheat: { kg: 0.10, packets: 1, meals: 1 },
    dal: { kg: 0.05, packets: 1, meals: 1 },
    biryani: { kg: 0.25, packets: 1, meals: 1 }
};

        const foodKey = foodName.trim().toLowerCase();
        const unitKey = unit.trim().toLowerCase();
        const serving = servings[foodKey]?.[unitKey];

        const expectedFoodRequirement = serving
    ? Number((Number(peopleToFeed) * serving).toFixed(2))
    : null;

        return res.json({
            ...result,
            peopleToFeed: Number(peopleToFeed),
            expectedFoodRequirement,
            requirementUnit: unit,
            requirementNote: serving
                ? "Estimated from the number of people to feed using an assumed serving quantity."
                : "No serving assumption is configured for this food and unit."
        });

    } catch (error) {
        console.error("Demand prediction error:", error.message);

        return res.status(503).json({
            error: "Demand prediction service is unavailable"
        });
    }
});

// ===============================
// Login Page
// ===============================

app.get("/login", (req, res) => {

    res.render("user/login", {
        message: ""
    });

});


// ===============================
// Login
// ===============================

app.post(
    "/login",

    passport.authenticate("local", {
        failureRedirect: "/login"
    }),

    (req, res) => {

        console.log(
            "Logged in user:",
            req.user
        );


        if (req.user.role === "donor") {

            return res.redirect(
                "/donor-dashboard"
            );

        }


        if (req.user.role === "ngo") {

            return res.redirect(
                "/ngo-dashboard"
            );

        }


        if (req.user.role === "volunteer") {

            return res.redirect(
                "/volunteer-dashboard"
            );

        }


        if (req.user.role === "admin") {

            return res.redirect(
                "/admin-dashboard"
            );

        }


        res.redirect("/login");

    }
);


// ===============================
// Logout
// ===============================

app.get("/logout", (req, res, next) => {

    req.logout((err) => {

        if (err) {
            return next(err);
        }

        req.session.destroy(() => {
            res.redirect("/login");
        });

    });

});


// ===============================
// Dashboards
// ===============================

app.get(
    "/donor-dashboard",
    (req, res) => {
        res.render("donor-dashboard");
    }
);


app.get("/donor-food-requests", (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "donor") {
        return res.redirect("/login");
    }

    res.render("donor-food-requests");
});


app.get("/my-donations", (req, res) => {
    res.render("my-donations");
});

app.get(
    "/ngo-dashboard",
    (req, res) => {
        res.render("ngo-dashboard");
    }
);

app.get("/ngo-details", (req, res) => {
    res.render("ngo-details");
});

app.get("/food-requests", (req, res) => {
    res.render("food-requests");
});

app.get("/demand-prediction", (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "ngo") {
        return res.redirect("/login");
    }

    res.render("demand-prediction");
});

app.get("/ngo-volunteers", (req,res)=>{
    res.render("ngo-volunteers");
});

app.get("/ngo-profile", (req, res) => {
    res.render("ngo-profile");
});

app.get(
    "/volunteer-dashboard",
    (req, res) => {
        res.render("volunteer-dashboard");
    }
);

app.get("/volunteer-profile", (req, res) => {
    res.render("volunteer-profile");
});


app.get(
    "/admin-dashboard",
    (req, res) => {
        res.render("admin-dashboard");
    }
);

app.get("/users", (req, res) => {
    res.render("users");
});

app.get("/verified-ngos", (req, res) => {
    res.render("verified-ngos");
});

app.get("/ngo-verification", (req, res) => {
    res.render("ngo-verification");
});

app.get("/volunteer-verification", (req, res) => {
    res.render("volunteer-verification");
});

app.get("/admin-donations", (req, res) => {
    res.render("admin-donations");
});


app.get("/reports", (req, res) => {
    res.render("reports");
});

app.get("/settings", (req, res) => {
    res.render("settings");
});
app.get("/donate", (req, res) => {
    res.render("donate", {
        foodName: req.query.foodName || "",
        requestId: req.query.requestId || "",
        ngo: req.query.ngo || ""
    });
});
app.get("/received-donations", (req, res) => {
    res.render("received-donations");
});


app.get("/available-tasks", (req, res) => {
    res.render("available-tasks");
});

app.get("/my-assignments", (req, res) => {
    res.render("my-assignments");
});

app.get("/delivery-history", (req, res) => {
    res.render("delivery-history");
});


app.get("/donor-profile", (req, res) => {
    res.render("donor-profile");
});


app.get("/notifications", (req, res) => {
    res.render("notifications");
});





app.get("/api/demand-history", async (req, res) => {
    try {
        if (!req.isAuthenticated() || req.user.role !== "ngo") {
            return res.status(401).json({
                error: "Please log in as an NGO"
            });
        }

        const requests = await FoodRequest.find({
            ngo: req.user._id,
            isTestData: false
        }).lean();

        const foodSummary = {};
        const weeklyDemand = {};

        for (const r of requests) {

            // Food summary
            const food = (r.foodName || "Unknown").trim();
            const unit = (r.unit || "kg").trim();
            const key = `${food.toLowerCase()}|${unit.toLowerCase()}`;

            if (!foodSummary[key]) {
                foodSummary[key] = {
                    foodName: food,
                    unit,
                    requestCount: 0,
                    requestedQuantity: 0,
                    fulfilledQuantity: 0,
                    fulfillmentRecords: 0
                };
            }

            const item = foodSummary[key];

            item.requestCount++;
            item.requestedQuantity += Number(r.quantity) || 0;

            if (
                r.status === "fulfilled" &&
                r.fulfilledQuantity != null &&
                r.fulfilledAt
            ) {
                item.fulfilledQuantity += Number(r.fulfilledQuantity);
                item.fulfillmentRecords++;
            }

            // Weekly people-to-feed calculation
            const people = Number(r.peopleToFeed);

            if (
                r.createdAt &&
                Number.isFinite(people) &&
                people > 0
            ) {
                const date = new Date(r.createdAt);

                if (!isNaN(date.getTime())) {

                    // Find Monday of the request's week (UTC)
                    const day = date.getUTCDay();
                    const difference = day === 0 ? 6 : day - 1;

                    date.setUTCDate(date.getUTCDate() - difference);
                    date.setUTCHours(0, 0, 0, 0);

                    const weekStart = date.toISOString().slice(0, 10);

                    if (!weeklyDemand[weekStart]) {
                        weeklyDemand[weekStart] = {
                            weekStart,
                            totalPeopleToFeed: 0
                        };
                    }

                    weeklyDemand[weekStart].totalPeopleToFeed += people;
                }
            }
        }

        return res.json({
            totalRequests: requests.length,

            pendingRequests: requests.filter(
                r => r.status === "pending"
            ).length,

            fulfilledRequests: requests.filter(
                r => r.status === "fulfilled"
            ).length,

            cancelledRequests: requests.filter(
                r => r.status === "cancelled"
            ).length,

            foodSummary: Object.values(foodSummary),

            weeklyDemand: Object.values(weeklyDemand)
                .sort((a, b) =>
                    a.weekStart.localeCompare(b.weekStart)
                ),

            trend: requests
                .filter(r => r.createdAt)
                .map(r => ({
                    date: new Date(r.createdAt)
                        .toISOString()
                        .slice(0, 10)
                }))
                .sort((a, b) => a.date.localeCompare(b.date))
        });

    } catch (error) {
        console.error("Demand history error:", error);

        return res.status(500).json({
            error: "Unable to load demand history"
        });
    }
});

// Weekly NGO demand summary
app.get("/api/weekly-demand-summary", async (req, res) => {
    try {
        if (!req.isAuthenticated() || req.user.role !== "ngo") {
            return res.status(401).json({
                error: "Please log in as an NGO"
            });
        }

        // Get the current week's Monday (UTC)
        const today = new Date();

        const startOfWeek = new Date(Date.UTC(
            today.getUTCFullYear(),
            today.getUTCMonth(),
            today.getUTCDate()
        ));

        const day = startOfWeek.getUTCDay();
        const daysSinceMonday = (day + 6) % 7;

        startOfWeek.setUTCDate(
            startOfWeek.getUTCDate() - daysSinceMonday
        );

        // Get next Monday
        const startOfNextWeek = new Date(startOfWeek);
        startOfNextWeek.setUTCDate(
            startOfNextWeek.getUTCDate() + 7
        );

        const query = {
            ngo: req.user._id,
            isTestData: false,
            createdAt: {
                $gte: startOfWeek,
                $lt: startOfNextWeek
            }
        };

        const [totalRequests, fulfilledRequests, pendingRequests] =
            await Promise.all([
                FoodRequest.countDocuments(query),
                FoodRequest.countDocuments({
                    ...query,
                    status: "fulfilled"
                }),
                FoodRequest.countDocuments({
                    ...query,
                    status: "pending"
                })
            ]);

        return res.json({
            totalRequests,
            fulfilledRequests,
            pendingRequests,
            weekStarting: startOfWeek.toISOString().slice(0, 10)
        });

    } catch (error) {
        console.error("Weekly demand summary error:", error);

        return res.status(500).json({
            error: "Unable to load weekly demand summary"
        });
    }
});


app.get("/api/forecast-readiness", async (req, res) => {
    try {
        if (!req.isAuthenticated() || req.user.role !== "ngo") {
            return res.status(401).json({
                error: "Please log in as an NGO."
            });
        }

        const requests = await FoodRequest.find({
            ngo: req.user._id,
            isTestData: false
        }).lean();

        const weeklyGroups = new Map();
        let missingPeopleToFeed = 0;

        for (const r of requests) {
            const people = Number(r.peopleToFeed);

            if (
                !r.createdAt ||
                r.peopleToFeed == null ||
                !Number.isFinite(people) ||
                people < 1
            ) {
                if (r.peopleToFeed == null ||
                    !Number.isFinite(people) ||
                    people < 1) {
                    missingPeopleToFeed++;
                }

                continue;
            }

            const createdAt = new Date(r.createdAt);
            const day = createdAt.getUTCDay();
            const daysFromMonday = (day + 6) % 7;

            const weekStart = new Date(createdAt);
            weekStart.setUTCDate(
                weekStart.getUTCDate() - daysFromMonday
            );
            weekStart.setUTCHours(0, 0, 0, 0);

            const weekKey = weekStart.toISOString().slice(0, 10);

            weeklyGroups.set(weekKey, true);
        }

        const weeklyObservations = weeklyGroups.size;

        return res.json({
            status: weeklyObservations >= 25
                ? "History available for review"
                : "Collect more history",

            genuineRequestRecords: requests.length,
            weeklyObservations,
            missingPeopleToFeed,
            minimumTarget: 25,
            modelTrained: false,

            message:
                "Weekly observations represent weeks with valid people-to-feed data. " +
                "This is a data-readiness check, not a model evaluation."
        });

    } catch (error) {
        console.error("Forecast readiness error:", error);

        return res.status(500).json({
            error: "Unable to check forecasting readiness."
        });
    }
});

app.post("/api/demo-predict", async (req, res) => {
    if (!req.isAuthenticated() || req.user.role !== "ngo") {
        return res.status(401).json({
            error: "Please log in as an NGO."
        });
    }

    try {
        const response = await axios.post(
            "http://127.0.0.1:5001/predict",
            {
                foodName: req.body.foodName,
                unit: req.body.unit,
                requiredDate: req.body.requiredDate
            },
            { timeout: 10000 }
        );

        return res.json(response.data);
    } catch (error) {
        console.error(
            "Demo prediction proxy error:",
            error.response?.data || error.message
        );

        return res.status(502).json({
            error: "Could not get a prediction from the Flask API. Check that Flask is running on port 5001."
        });
    }
});


app.get("/api/ngo-demand-predict", async (req, res) => {
    try {
        if (!req.isAuthenticated() || req.user.role !== "ngo") {
            return res.status(401).json({
                error: "Please log in as an NGO."
            });
        }

        const ngo = await NGO.findById(req.user._id);

        if (!ngo) {
            return res.status(404).json({
                error: "NGO profile not found."
            });
        }

        const response = await axios.get(
            `${NGO_FORECAST_URL}/predict`,
            {
                params: {
                    ngo_id: String(ngo._id)
                },
                timeout: 10000
            }
        );

        return res.json(response.data);

    } catch (error) {
        console.error(
            "NGO forecast error:",
            error.response?.data || error.message
        );

        return res.status(502).json({
            error: "Could not connect to NGO forecasting service."
        });
    }
});





// ===============================
// Start Server
// ===============================

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {

    console.log(
        `Server running on http://localhost:${PORT}`
    );

});
