
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const NGO = require("./models/ngo");
require("dotenv").config();

async function resetPassword() {
    try {
        await mongoose.connect(
    "mongodb://127.0.0.1:27017/majorProject"
);

        const ngo = await NGO.findOne({
            email: "helpinghands@gmail.com"
        });

        if (!ngo) {
            console.log("Hope community Foundation NGO not found.");
            return;
        }

        const newPassword = "hh@123";

        ngo.password = await bcrypt.hash(newPassword, 10);
        await ngo.save();

        console.log("Password reset successfully!");
        console.log("Email: helpinghands@gmail.com");
        console.log("Temporary password: ChangeThis@123");

    } catch (error) {
        console.log("Error:", error.message);
    } finally {
        await mongoose.disconnect();
    }
}

resetPassword();
