
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const User = require("./models/user");

const MONGO_URI =
    process.env.MONGO_URI ||
    "mongodb://127.0.0.1:27017/majorProject";

async function createAdmin() {

    try {

        await mongoose.connect(MONGO_URI);

        console.log("MongoDB connected");

        const existingAdmin = await User.findOne({
            email: "admin@foodbridge.com"
        });

        if (existingAdmin) {

            console.log("Admin already exists");

            process.exit();

        }

        const hashedPassword =
            await bcrypt.hash("Admin@123", 10);

        await User.create({

            name: "Admin",

            email: "admin@foodbridge.com",

            phone: "9999999999",

            password: hashedPassword,

            role: "admin",

            status: "verified"

        });

        console.log("Admin created successfully");

        console.log("Email: admin@foodbridge.com");
        console.log("Password: Admin@123");

        process.exit();

    } catch (error) {

        console.log("Error creating admin:", error);

        process.exit(1);

    }
}

createAdmin();
