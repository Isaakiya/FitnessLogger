// ==================================================
// 1. IMPORT PACKAGES
// ==================================================

const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const flash = require('connect-flash');

const app = express();


// ==================================================
// 2. MYSQL CONNECTION
// ==================================================
const connection = mysql.createConnection({
    host: 'c237-loosee-mysql.mysql.database.azure.com',
    user: 'c237_015',
    password: 'c237015@2026!',
    database: 'c237_015_team2ca2',
    ssl: {
        rejectUnauthorized: true
    }
});

connection.connect((err) => {
    if (err) {
        console.error('Error connecting to MySQL:', err);
        return;
    }

    console.log('Connected to MySQL database');
});

// ==================================================
// 3. EXPRESS AND EJS SETUP
// ==================================================

app.set('view engine', 'ejs');

app.use(express.static('public'));

app.use(express.urlencoded({
    extended: false
}));


// ==================================================
// 4. SESSION SETUP
// ==================================================

app.use(session({
    secret: 'secret',
    resave: false,
    saveUninitialized: true,

    cookie: {
        maxAge: 1000 * 60 * 60 * 24 * 7
    }
}));


// ==================================================
// 5. FLASH MESSAGE SETUP
// ==================================================

app.use(flash());


// ==================================================
// 6. VARIABLES AVAILABLE IN ALL EJS PAGES
// ==================================================

app.use((req, res, next) => {
    res.locals.user = req.session.user;

    res.locals.successMessage =
        req.flash('success');

    res.locals.errorMessage =
        req.flash('error');

    next();
});


// ==================================================
// 7. CHECK WHETHER USER IS LOGGED IN
// ==================================================

const checkAuthenticated = (req, res, next) => {
    if (!req.session.user) {
        req.flash(
            'error',
            'Please log in first.'
        );

        return res.redirect('/login');
    }

    next();
};


// ==================================================
// 8. REGISTRATION VALIDATION
// ==================================================

const validateRegistration = (req, res, next) => {
    const username = req.body.username;
    const email = req.body.email;
    const password = req.body.password;
    const address = req.body.address;
    const contact = req.body.contact;

    if (
        !username ||
        !email ||
        !password ||
        !address ||
        !contact
    ) {
        req.flash(
            'error',
            'All fields are required.'
        );

        req.flash(
            'formData',
            req.body
        );

        return res.redirect('/register');
    }

    if (password.length < 6) {
        req.flash(
            'error',
            'Password must be at least 6 characters.'
        );

        req.flash(
            'formData',
            req.body
        );

        return res.redirect('/register');
    }

    next();
};


// ==================================================
// 9. WORKOUT VALIDATION
// ==================================================

const validateWorkout = (req, res, next) => {
    const exerciseName =
        req.body.exercise_name;

    const sets =
        req.body.sets;

    const repetitions =
        req.body.repetitions;

    const weight =
        req.body.weight;

    const duration =
        req.body.duration;

    const workoutDate =
        req.body.workout_date;

    let redirectPage = '/addWorkout';

    if (req.params.id) {
        redirectPage =
            '/editWorkout/' + req.params.id;
    }

    if (
        !exerciseName ||
        !sets ||
        !repetitions ||
        weight === '' ||
        !duration ||
        !workoutDate
    ) {
        req.flash(
            'error',
            'All workout fields are required.'
        );

        req.flash(
            'formData',
            req.body
        );

        return res.redirect(redirectPage);
    }

    if (sets <= 0) {
        req.flash(
            'error',
            'Sets must be more than 0.'
        );

        return res.redirect(redirectPage);
    }

    if (repetitions <= 0) {
        req.flash(
            'error',
            'Repetitions must be more than 0.'
        );

        return res.redirect(redirectPage);
    }

    if (weight < 0) {
        req.flash(
            'error',
            'Weight cannot be negative.'
        );

        return res.redirect(redirectPage);
    }

    if (duration <= 0) {
        req.flash(
            'error',
            'Duration must be more than 0.'
        );

        return res.redirect(redirectPage);
    }

    next();
};


// ==================================================
// 10. HOME PAGE
// ==================================================

app.get('/', (req, res) => {
    if (req.session.user) {
        return res.redirect('/workoutshistory');
    }

    res.render('homepage');
});


// ==================================================
// 11. DISPLAY REGISTRATION PAGE
// ==================================================

app.get('/register', (req, res) => {
    const formData =
        req.flash('formData')[0] || {};

    res.render('register', {
        formData: formData
    });
});


// ==================================================
// 12. PROCESS REGISTRATION
// ==================================================

app.post(
    '/register',
    validateRegistration,
    (req, res) => {
        const username =
            req.body.username;

        const email =
            req.body.email;

        const password =
            req.body.password;

        const address =
            req.body.address;

        const contact =
            req.body.contact;

        const checkSql = `
            SELECT *
            FROM users
            WHERE email = ?
        `;

        connection.query(
            checkSql,
            [email],
            (error, results) => {
                if (error) {
                    console.error(
                        'Error checking user:',
                        error
                    );

                    req.flash(
                        'error',
                        'Error checking account.'
                    );

                    return res.redirect(
                        '/register'
                    );
                }

                if (results.length > 0) {
                    req.flash(
                        'error',
                        'Email already exists.'
                    );

                    req.flash(
                        'formData',
                        req.body
                    );

                    return res.redirect(
                        '/register'
                    );
                }

                const insertSql = `
                    INSERT INTO users
                    (
                        username,
                        email,
                        password,
                        address,
                        contact_number,
                        role
                    )
                    VALUES (?, ?, SHA2(?,256), ?, ?, ?)
                `;

                const values = [
                    username,
                    email,
                    password,
                    address,
                    contact,
                    'user'
                ];

                connection.query(
                    insertSql,
                    values,
                    (insertError) => {
                        if (insertError) {
                            console.error(
                                'Error registering user:',
                                insertError
                            );

                            req.flash(
                                'error',
                                'Unable to register.'
                            );

                            return res.redirect(
                                '/register'
                            );
                        }

                        req.flash(
                            'success',
                            'Registration successful. Please log in.'
                        );

                        res.redirect('/login');
                    }
                );
            }
        );
    }
);


// ==================================================
// 13. DISPLAY LOGIN PAGE
// ==================================================

app.get('/login', (req, res) => {
    res.render('login');
});


// ==================================================
// 14. PROCESS LOGIN
// ==================================================

app.post('/login', (req, res) => {
    const email =
        req.body.email;

    const password =
        req.body.password;

    if (!email || !password) {
        req.flash(
            'error',
            'Email and password are required.'
        );

        return res.redirect('/login');
    }

    const sql = `
        SELECT *
        FROM users
        WHERE email = ?
        AND password = SHA1(?)
    `;

    connection.query(
        sql,
        [email, password],
        (error, results) => {
            if (error) {
                console.error(
                    'Login error:',
                    error
                );

                req.flash(
                    'error',
                    'Unable to log in.'
                );

                return res.redirect('/login');
            }

            if (results.length === 0) {
                req.flash(
                    'error',
                    'Invalid email or password.'
                );

                return res.redirect('/login');
            }

            const user = results[0];

            req.session.user = user;

            req.flash(
                'success',
                'Login successful.'
            );

            res.redirect('/workoutshistory');
        }
    );
});


// ==================================================
// 15. LOGOUT
// ==================================================

app.get('/logout', (req, res) => {
    req.session.destroy((error) => {
        if (error) {
            console.error(
                'Logout error:',
                error
            );

            return res.send(
                'Unable to log out.'
            );
        }

        res.redirect('/login');
    });
});


// ==================================================
// 16. DISPLAY WORKOUT HISTORY
// ==================================================

app.get(
    '/workoutshistory',
    checkAuthenticated,
    (req, res) => {
        const userId =
            req.session.user.id;

        const sql = `
            SELECT *
            FROM workouts 
            WHERE user_id = ?
            ORDER BY workout_date DESC,
            workout_id DESC
        `;

        connection.query(
            sql,
            [userId],
            (error, results) => {
                if (error) {
                    console.error(
                        'Error retrieving workouts:',
                        error
                    );

                    return res.send(
                        'Error retrieving workout history.'
                    );
                }

                res.render('workoutshistory', {
                    workouts: results
                });
            }
        );
    }
);


// ==================================================
// 17. DISPLAY ADD WORKOUT PAGE
// ==================================================

app.get(
    '/addWorkout',
    checkAuthenticated,
    (req, res) => {
        const formData =
            req.flash('formData')[0] || {};

        res.render('addWorkout', {
            formData: formData
        });
    }
);


// ==================================================
// 18. ADD A NEW WORKOUT
// ==================================================

app.post(
    '/addWorkout',
    checkAuthenticated,
    validateWorkout,
    (req, res) => {
        const userId =
            req.session.user.id;

        const exerciseName =
            req.body.exercise_name;

        const sets =
            req.body.sets;

        const repetitions =
            req.body.repetitions;

        const weight =
            req.body.weight;

        const duration =
            req.body.duration;

        const workoutDate =
            req.body.workout_date;

        const sql = `
            INSERT INTO workouts
            (
                user_id,
                exercise_name,
                sets,
                repetitions,
                weight,
                duration,
                workout_date
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        const values = [
            userId,
            exerciseName,
            sets,
            repetitions,
            weight,
            duration,
            workoutDate
        ];

        connection.query(
            sql,
            values,
            (error) => {
                if (error) {
                    console.error(
                        'Error adding workout:',
                        error
                    );

                    req.flash(
                        'error',
                        'Unable to add workout.'
                    );

                    req.flash(
                        'formData',
                        req.body
                    );

                    return res.redirect(
                        '/addWorkout'
                    );
                }

                req.flash(
                    'success',
                    'Workout added successfully.'
                );

                res.redirect('/workoutshistory');
            }
        );
    }
);




// ==================================================
// 20. DISPLAY EDIT WORKOUT PAGE
// ==================================================

app.get(
    '/editWorkout/:id',
    checkAuthenticated,
    (req, res) => {
        const workoutId =
            req.params.id;

        const userId =
            req.session.user.id;

        const sql = `
            SELECT *
            FROM workouts 
            WHERE workout_id = ?
            AND user_id = ?
        `;

        connection.query(
            sql,
            [workoutId, userId],
            (error, results) => {
                if (error) {
                    console.error(
                        'Error retrieving workout:',
                        error
                    );

                    return res.send(
                        'Error retrieving workout.'
                    );
                }

                if (results.length === 0) {
                    return res.send(
                        'Workout not found.'
                    );
                }

                res.render(
                    'editWorkout',
                    {
                        workout: results[0]
                    }
                );
            }
        );
    }
);


// ==================================================
// 21. UPDATE WORKOUT
// ==================================================

app.post(
    '/editWorkout/:id',
    checkAuthenticated,
    validateWorkout,
    (req, res) => {
        const workoutId =
            req.params.id;

        const userId =
            req.session.user.id;

        const exerciseName =
            req.body.exercise_name;

        const sets =
            req.body.sets;

        const repetitions =
            req.body.repetitions;

        const weight =
            req.body.weight;

        const duration =
            req.body.duration;

        const workoutDate =
            req.body.workout_date;

        const sql = `
            UPDATE workouts
            SET exercise_name = ?,
                sets = ?,
                repetitions = ?,
                weight = ?,
                duration = ?,
                workout_date = ?
            WHERE workout_id = ?
            AND user_id = ?
        `;

        const values = [
            exerciseName,
            sets,
            repetitions,
            weight,
            duration,
            workoutDate,
            workoutId,
            userId
        ];

        connection.query(
            sql,
            values,
            (error, results) => {
                if (error) {
                    console.error(
                        'Error updating workout:',
                        error
                    );

                    req.flash(
                        'error',
                        'Unable to update workout.'
                    );

                    return res.redirect(
                        '/editWorkout/' + workoutId
                    );
                }

                if (
                    results.affectedRows === 0
                ) {
                    return res.send(
                        'Workout not found.'
                    );
                }

                req.flash(
                    'success',
                    'Workout updated successfully.'
                );

                res.redirect('/workoutshistory');
            }
        );
    }
);


// ==================================================
// 22. DELETE WORKOUT
// ==================================================

app.post(
    '/deleteWorkout/:id',
    checkAuthenticated,
    (req, res) => {
        const workoutId =
            req.params.id;

        const userId =
            req.session.user.id;

        const sql = `
            DELETE FROM workouts
            WHERE workout_id = ?
            AND user_id = ?
        `;

        connection.query(
            sql,
            [workoutId, userId],
            (error, results) => {
                if (error) {
                    console.error(
                        'Error deleting workout:',
                        error
                    );

                    req.flash(
                        'error',
                        'Unable to delete workout.'
                    );

                    return res.redirect(
                        '/workoutshistory'
                    );
                }

                if (
                    results.affectedRows === 0
                ) {
                    return res.send(
                        'Workout not found.'
                    );
                }

                req.flash(
                    'success',
                    'Workout deleted successfully.'
                );

                res.redirect('/workoutshistory');
            }
        );
    }
);


// ==================================================
// 23. PAGE NOT FOUND
// ==================================================

app.use((req, res) => {
    res.send('Page not found.');
});

//bryan progress page
app.post('/progress', checkAuthenticated, (req, res) => {
    res.redirect('/progress');
});

// ==================================================
// 24. START SERVER
// ==================================================

app.listen(3000, () => {
    console.log(
        'Server started at http://localhost:3000'
    );
});
