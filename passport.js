
const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const bcrypt = require("bcryptjs");

const User = require("./models/user");
const NGO = require("./models/ngo");

// ===============================
// Local Login Strategy
// ===============================

passport.use(
    new LocalStrategy(
        {
            usernameField: "email",
            passwordField: "password"
        },

        async (email, password, done) => {

            try {

                // ===============================
                // Check User
                // Donor / Volunteer / Admin
                // ===============================

                const user = await User.findOne({ email });

                if (user) {

                    const match = await bcrypt.compare(
                        password,
                        user.password
                    );

                    if (!match) {
                        return done(null, false, {
                            message: "Invalid password"
                        });
                    }

                    return done(null, {
                        id: user._id,
                        name: user.name,
                        email: user.email,
                        role: user.role,
                        status: user.status,
                        model: "User"
                    });
                }

                // ===============================
                // Check NGO
                // ===============================

                const ngo = await NGO.findOne({ email });

                if (!ngo) {
                    return done(null, false, {
                        message: "User not found"
                    });
                }

                const match = await bcrypt.compare(
                    password,
                    ngo.password
                );

                if (!match) {
                    return done(null, false, {
                        message: "Invalid password"
                    });
                }

                return done(null, {
                    id: ngo._id,
                    name: ngo.name,
                    email: ngo.email,
                    role: "ngo",
                    status: ngo.status,
                    model: "NGO"
                });

            } catch (err) {

                return done(err);

            }
        }
    )
);

// ===============================
// Serialize User
// ===============================

passport.serializeUser((user, done) => {

    done(
        null,
        `${user.model}:${user.id}`
    );

});

// ===============================
// Deserialize User
// ===============================

passport.deserializeUser(async (data, done) => {

    try {

        const [model, id] = data.split(":");

        // ===============================
        // Normal User
        // ===============================

        if (model === "User") {

            const user = await User.findById(id);

            if (!user) {
                return done(null, false);
            }

            return done(null, user);
        }

        // ===============================
        // NGO
        // ===============================

        if (model === "NGO") {

            const ngo = await NGO.findById(id);

            if (!ngo) {
                return done(null, false);
            }

            return done(null, ngo);
        }

        return done(null, false);

    } catch (err) {

        return done(err);

    }
});

module.exports = passport;

