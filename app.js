// ==================================================
// 1. IMPORT PACKAGES
// ==================================================

const express = require('express');
const mysql = require('mysql2');
const session = require('express-session');
const flash = require('connect-flash');

const app = express();

// =========================
// Isaac - Workout Statistics
// =========================

function formatDurationDisplay(totalMinutes) {
    const minutes = Number(totalMinutes);

    if (!Number.isFinite(minutes) || minutes <= 0) {
        return '0 min';
    }

    const hours = Math.floor(minutes / 60);
    const remainingMinutes = Math.round(minutes % 60);

    if (hours > 0 && remainingMinutes > 0) {
        return `${hours} h ${remainingMinutes} min`;
    }

    if (hours > 0) {
        return `${hours} h`;
    }

    return `${remainingMinutes} min`;
}

function getWorkoutSummary(workouts) {
    const totalWorkouts = workouts.length;
    const totalDurationMinutes = workouts.reduce((sum, workout) => {
        const duration = Number(workout.duration);
        return sum + (Number.isFinite(duration) ? duration : 0);
    }, 0);

    const totalWeightLifted = workouts.reduce((sum, workout) => {
        const sets = Number(workout.sets);
        const repetitions = Number(workout.repetitions);
        const weight = Number(workout.weight);

        const validSets = Number.isFinite(sets) ? sets : 0;
        const validReps = Number.isFinite(repetitions) ? repetitions : 0;
        const validWeight = Number.isFinite(weight) ? weight : 0;

        return sum + validSets * validReps * validWeight;
    }, 0);

    const totalHoursTrained = Number((totalDurationMinutes / 60).toFixed(2));
    const averageWorkoutDuration = totalWorkouts > 0
        ? Number((totalDurationMinutes / totalWorkouts).toFixed(2))
        : 0;

    const heaviestLift = workouts.reduce((max, workout) => {
        const weight = Number(workout.weight);
        return Number.isFinite(weight) ? Math.max(max, weight) : max;
    }, 0);

    return {
        totalWorkouts,
        totalDurationMinutes: Number(totalDurationMinutes.toFixed(2)),
        totalHoursTrained,
        totalHoursTrainedDisplay: formatDurationDisplay(totalDurationMinutes),
        totalWeightLifted: Number(totalWeightLifted.toFixed(2)),
        averageWorkoutDuration,
        averageWorkoutDurationDisplay: formatDurationDisplay(totalWorkouts > 0 ? totalDurationMinutes / totalWorkouts : 0),
        heaviestLift: Number(heaviestLift.toFixed(2))
    };
}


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

const workoutHistoryScript = [
    "document.addEventListener('DOMContentLoaded', () => {",
    "    const pbNotificationElement = document.getElementById('pb-alert');",
    "    const pbNotificationData = document.getElementById('pbNotificationData');",
    "    const personalBestTableBody = document.getElementById('personalBestTableBody');",
    "    const pbSearchInput = document.getElementById('pbSearchInput');",
    "    const workoutExerciseSearch = document.getElementById('workoutExerciseSearch');",
    "    const workoutDateStart = document.getElementById('workoutDateStart');",
    "    const workoutDateEnd = document.getElementById('workoutDateEnd');",
    "    const workoutHistoryTable = document.getElementById('workoutHistoryTable');",
    "    const workoutHistoryBody = document.getElementById('workoutHistoryTableBody');",
    "    const workoutSortSelect = document.getElementById('workoutSortSelect');",
    "    const statValueElements = document.querySelectorAll('.stat-value');",
    "    const deleteForms = document.querySelectorAll('.delete-workout-form');",
    "    const deleteModalElement = document.getElementById('deleteWorkoutModal');",
    "    const confirmDeleteButton = document.getElementById('confirmDeleteWorkoutBtn');",
    "    const deleteModal = deleteModalElement ? new bootstrap.Modal(deleteModalElement) : null;",
    "    let pendingDeleteForm = null;",
    "",
    "    // =========================",
    "    // Isaac - Personal Best",
    "    // =========================",
    "",
    "    const pbData = pbNotificationData",
    "        ? JSON.parse(pbNotificationData.textContent || '{}')",
    "        : null;",
    "",
    "    const normalizeText = (value) => String(value || '').toLowerCase().trim();",
    "",
    "    const formatDuration = (minutes) => {",
    "        const totalMinutes = Number(minutes || 0);",
    "        if (!Number.isFinite(totalMinutes) || totalMinutes <= 0) {",
    "            return '0 min';",
    "        }",
    "",
    "        const hours = Math.floor(totalMinutes / 60);",
    "        const remainingMinutes = Math.round(totalMinutes % 60);",
    "",
    "        if (hours > 0 && remainingMinutes > 0) {",
    "            return `${hours} h ${remainingMinutes} min`;",
    "        }",
    "",
    "        if (hours > 0) {",
    "            return `${hours} h`;",
    "        }",
    "",
    "        return `${remainingMinutes} min`;",
    "    };",
    "",
    "    const fadeAlert = () => {",
    "        if (!pbNotificationElement) {",
    "            return;",
    "        }",
    "",
    "        setTimeout(() => {",
    "            pbNotificationElement.classList.remove('show');",
    "            pbNotificationElement.classList.add('fade');",
    "",
    "            setTimeout(() => {",
    "                pbNotificationElement.style.display = 'none';",
    "            }, 250);",
    "        }, 4000);",
    "    };",
    "",
    "    const scrollToPersonalBest = () => {",
    "        if (!personalBestTableBody || !pbData || !pbData.isNewPB) {",
    "            return;",
    "        }",
    "",
    "        const personalBestCard = document.getElementById('personal-best-card');",
    "",
    "        if (personalBestCard) {",
    "            setTimeout(() => {",
    "                personalBestCard.scrollIntoView({",
    "                    behavior: 'smooth',",
    "                    block: 'start'",
    "                });",
    "            }, 150);",
    "        }",
    "    };",
    "",
    "    const highlightNewPB = () => {",
    "        if (!personalBestTableBody || !pbData || !pbData.isNewPB) {",
    "            return;",
    "        }",
    "",
    "        const rows = personalBestTableBody.querySelectorAll('tr');",
    "",
    "        rows.forEach((row) => {",
    "            const exerciseName = row.dataset.exerciseName;",
    "",
    "            if (exerciseName === pbData.exerciseName) {",
    "                row.classList.add('table-success', 'fw-semibold');",
    "",
    "                setTimeout(() => {",
    "                    row.classList.remove('table-success', 'fw-semibold');",
    "                }, 4000);",
    "            }",
    "        });",
    "    };",
    "",
    "    const animateNumber = (element) => {",
    "        const targetValue = Number(element.dataset.target || 0);",
    "        const decimals = Number(element.dataset.decimals || 0);",
    "        const suffix = element.dataset.suffix || '';",
    "        const formatType = element.dataset.format || 'number';",
    "        const duration = 900;",
    "        const startTime = performance.now();",
    "",
    "        const animate = (currentTime) => {",
    "            const elapsed = currentTime - startTime;",
    "            const progress = Math.min(elapsed / duration, 1);",
    "            const currentValue = formatType === 'duration'",
    "                ? Math.round(progress * targetValue)",
    "                : Number((progress * targetValue).toFixed(decimals));",
    "",
    "            if (formatType === 'duration') {",
    "                element.textContent = formatDuration(currentValue);",
    "            } else {",
    "                const displayValue = Number(currentValue).toLocaleString(undefined, {",
    "                    minimumFractionDigits: decimals,",
    "                    maximumFractionDigits: decimals",
    "                });",
    "",
    "                element.textContent = `${displayValue}${suffix ? ` ${suffix}` : ''}`;",
    "            }",
    "",
    "            if (progress < 1) {",
    "                window.requestAnimationFrame(animate);",
    "            } else if (formatType === 'duration') {",
    "                element.textContent = formatDuration(targetValue);",
    "            } else {",
    "                const finalValue = Number(targetValue).toLocaleString(undefined, {",
    "                    minimumFractionDigits: decimals,",
    "                    maximumFractionDigits: decimals",
    "                });",
    "                element.textContent = `${finalValue}${suffix ? ` ${suffix}` : ''}`;",
    "            }",
    "        };",
    "",
    "        window.requestAnimationFrame(animate);",
    "    };",
    "",
    "    const initStatAnimation = () => {",
    "        if (!statValueElements || statValueElements.length === 0) {",
    "            return;",
    "        }",
    "",
    "        statValueElements.forEach((element) => {",
    "            animateNumber(element);",
    "        });",
    "    };",
    "",
    "    // =========================",
    "    // Isaac - Personal Best",
    "    // =========================",
    "",
    "    const filterPersonalBestList = () => {",
    "        if (!personalBestTableBody) {",
    "            return;",
    "        }",
    "",
    "        const query = normalizeText(pbSearchInput.value);",
    "        const rows = personalBestTableBody.querySelectorAll('tr');",
    "",
    "        rows.forEach((row) => {",
    "            const exerciseName = normalizeText(row.dataset.exerciseName || '');",
    "            const isVisible = exerciseName.includes(query);",
    "            row.style.display = isVisible ? '' : 'none';",
    "        });",
    "    };",
    "",
    "    const parseDateValue = (input) => {",
    "        if (!input) {",
    "            return null;",
    "        }",
    "",
    "        const parsed = new Date(`${input}T00:00:00`);",
    "        return Number.isNaN(parsed.getTime()) ? null : parsed;",
    "    };",
    "",
    "    // =========================",
    "    // Isaac - Workout Statistics",
    "    // =========================",
    "",
    "    const filterWorkoutHistory = () => {",
    "        if (!workoutHistoryBody || !workoutHistoryTable) {",
    "            return;",
    "        }",
    "",
    "        const searchQuery = normalizeText(workoutExerciseSearch.value);",
    "        const startDate = parseDateValue(workoutDateStart.value);",
    "        const endDate = parseDateValue(workoutDateEnd.value);",
    "        const sortValue = workoutSortSelect ? workoutSortSelect.value : 'newest';",
    "",
    "        const rows = Array.from(workoutHistoryBody.querySelectorAll('tr'));",
    "        const filteredRows = rows.filter((row) => {",
    "            const exerciseName = normalizeText(row.dataset.exercise || '');",
    "            const workoutDate = parseDateValue(row.dataset.date);",
    "",
    "            let matchesExercise = true;",
    "            let matchesDate = true;",
    "",
    "            if (searchQuery) {",
    "                matchesExercise = exerciseName.includes(searchQuery);",
    "            }",
    "",
    "            if (startDate && workoutDate) {",
    "                matchesDate = workoutDate >= startDate;",
    "            }",
    "",
    "            if (endDate && workoutDate) {",
    "                matchesDate = matchesDate && workoutDate <= endDate;",
    "            }",
    "",
    "            return matchesExercise && matchesDate;",
    "        });",
    "",
    "        const sortedRows = filteredRows.sort((left, right) => {",
    "            const leftWeight = Number(left.dataset.weight || 0);",
    "            const rightWeight = Number(right.dataset.weight || 0);",
    "",
    "            if (sortValue === 'weight-asc') {",
    "                return leftWeight - rightWeight;",
    "            }",
    "",
    "            if (sortValue === 'weight-desc') {",
    "                return rightWeight - leftWeight;",
    "            }",
    "",
    "            const leftDate = Date.parse(left.dataset.date || '');",
    "            const rightDate = Date.parse(right.dataset.date || '');",
    "",
    "            if (sortValue === 'oldest') {",
    "                return leftDate - rightDate;",
    "            }",
    "",
    "            return rightDate - leftDate;",
    "        });",
    "",
    "        const fragment = document.createDocumentFragment();",
    "        rows.forEach((row) => {",
    "            row.style.display = 'none';",
    "        });",
    "",
    "        sortedRows.forEach((row) => {",
    "            row.style.display = '';",
    "            fragment.appendChild(row);",
    "        });",
    "",
    "        workoutHistoryBody.appendChild(fragment);",
    "    };",
    "",
    "    if (pbNotificationElement) {",
    "        fadeAlert();",
    "        scrollToPersonalBest();",
    "        highlightNewPB();",
    "    }",
    "",
    "    initStatAnimation();",
    "    filterWorkoutHistory();",
    "",
    "    if (pbSearchInput) {",
    "        pbSearchInput.addEventListener('input', filterPersonalBestList);",
    "    }",
    "",
    "    if (workoutExerciseSearch) {",
    "        workoutExerciseSearch.addEventListener('input', filterWorkoutHistory);",
    "    }",
    "",
    "    if (workoutDateStart) {",
    "        workoutDateStart.addEventListener('change', filterWorkoutHistory);",
    "    }",
    "",
    "    if (workoutDateEnd) {",
    "        workoutDateEnd.addEventListener('change', filterWorkoutHistory);",
    "    }",
    "",
    "    if (workoutSortSelect) {",
    "        workoutSortSelect.addEventListener('change', filterWorkoutHistory);",
    "    }",
    "",
    "    deleteForms.forEach((form) => {",
    "        const deleteButton = form.querySelector('button[type=\"submit\"]');",
    "",
    "        if (!deleteButton || !deleteModal) {",
    "            return;",
    "        }",
    "",
    "        deleteButton.addEventListener('click', (event) => {",
    "            event.preventDefault();",
    "            pendingDeleteForm = form;",
    "            deleteModal.show();",
    "        });",
    "    });",
    "",
    "    if (confirmDeleteButton) {",
    "        confirmDeleteButton.addEventListener('click', () => {",
    "            if (pendingDeleteForm) {",
    "                pendingDeleteForm.submit();",
    "            }",
    "        });",
    "    }",
    "});"
].join('\n');

app.get('/js/workoutHistory.js', (req, res) => {
    res.type('application/javascript');
    res.send(workoutHistoryScript);
});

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
    const email = req.body.email;
    const password = req.body.password;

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
        AND password = SHA2(?, 256)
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

        const workoutSql = `
            SELECT *
            FROM workouts
            WHERE user_id = ?
            ORDER BY workout_date DESC,
            workout_id DESC
        `;

        // =========================
        // Isaac - Personal Best
        // =========================

        const personalBestSql = `
            SELECT
                pb.exercise_name,
                pb.best_weight,
                MIN(w.workout_date) AS date_achieved
            FROM workouts w
            INNER JOIN (
                SELECT
                    exercise_name,
                    MAX(weight) AS best_weight
                FROM workouts
                WHERE user_id = ?
                GROUP BY exercise_name
            ) pb ON w.exercise_name = pb.exercise_name
            AND w.weight = pb.best_weight
            WHERE w.user_id = ?
            GROUP BY pb.exercise_name, pb.best_weight
            ORDER BY pb.exercise_name ASC
        `;

        connection.query(
            workoutSql,
            [userId],
            (workoutError, workoutResults) => {
                if (workoutError) {
                    console.error(
                        'Error retrieving workouts:',
                        workoutError
                    );

                    return res.send(
                        'Error retrieving workout history.'
                    );
                }

                connection.query(
                    personalBestSql,
                    [userId, userId],
                    (personalBestError, personalBestResults) => {
                        if (personalBestError) {
                            console.error(
                                'Error retrieving personal best:',
                                personalBestError
                            );

                            return res.send(
                                'Error retrieving workout statistics.'
                            );
                        }

                        const stats = getWorkoutSummary(workoutResults);
                        const pbFlash = req.flash('pbNotification');
                        let pbNotification = null;

                        if (pbFlash && pbFlash.length > 0) {
                            try {
                                pbNotification = JSON.parse(pbFlash[0]);
                            } catch (parseError) {
                                console.error(
                                    'Error parsing PB notification:',
                                    parseError
                                );
                            }
                        }

                        res.render('workoutshistory', {
                            workouts: workoutResults,
                            stats: stats,
                            personalBest: personalBestResults,
                            pbNotification: pbNotification,
                            hasWorkoutData: workoutResults.length > 0
                        });
                    }
                );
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
            Number(req.body.weight);

        const duration =
            req.body.duration;

        const workoutDate =
            req.body.workout_date;

        // =========================
        // Isaac - Personal Best
        // =========================

        const pbSql = `
            SELECT MAX(weight) AS previous_pb
            FROM workouts
            WHERE user_id = ?
            AND exercise_name = ?
        `;

        connection.query(
            pbSql,
            [userId, exerciseName],
            (pbError, pbResults) => {
                if (pbError) {
                    console.error(
                        'Error checking previous PB:',
                        pbError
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

                const previousPB =
                    pbResults[0].previous_pb
                        ? Number(pbResults[0].previous_pb)
                        : 0;

                const isNewPB =
                    weight > previousPB;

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

                        if (isNewPB) {
                            const improvementKg = Number((weight - previousPB).toFixed(2));
                            const improvementPct = previousPB > 0
                                ? Number(((improvementKg / previousPB) * 100).toFixed(1))
                                : null;

                            req.flash(
                                'pbNotification',
                                JSON.stringify({
                                    exerciseName,
                                    oldPB: previousPB,
                                    newPB: weight,
                                    improvementKg,
                                    improvementPct,
                                    isNewPB: true
                                })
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
            Number(req.body.weight);

        const duration =
            req.body.duration;

        const workoutDate =
            req.body.workout_date;

        // =========================
        // Isaac - Personal Best
        // =========================

        const pbSql = `
            SELECT MAX(weight) AS previous_pb
            FROM workouts
            WHERE user_id = ?
            AND exercise_name = ?
            AND workout_id != ?
        `;

        connection.query(
            pbSql,
            [userId, exerciseName, workoutId],
            (pbError, pbResults) => {
                if (pbError) {
                    console.error(
                        'Error checking previous PB:',
                        pbError
                    );

                    req.flash(
                        'error',
                        'Unable to update workout.'
                    );

                    return res.redirect(
                        '/editWorkout/' + workoutId
                    );
                }

                const previousPB =
                    pbResults[0].previous_pb
                        ? Number(pbResults[0].previous_pb)
                        : 0;

                const isNewPB =
                    weight > previousPB;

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

                        if (isNewPB) {
                            const improvementKg = Number((weight - previousPB).toFixed(2));
                            const improvementPct = previousPB > 0
                                ? Number(((improvementKg / previousPB) * 100).toFixed(1))
                                : null;

                            req.flash(
                                'pbNotification',
                                JSON.stringify({
                                    exerciseName,
                                    oldPB: previousPB,
                                    newPB: weight,
                                    improvementKg,
                                    improvementPct,
                                    isNewPB: true
                                })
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
