## Workout Performance Tracker implementation plan

This plan extends your existing app without adding duplicate pages or unnecessary routes. It reuses app.js, the current EJS views, session auth, MySQL connection, and your existing project structure.

### 1. Files to modify

- app.js
  - extend workout CRUD routes
  - add PB detection/recalculation logic
  - keep existing session auth and MySQL connection

- views/workoutshistory.ejs
  - display stats, current PBs, workout history
  - show PB notification and highlight PB changes
  - include JavaScript hooks for filtering, search, animation, and PB feedback
  - include client-side scripts for alert fade, scroll, and row highlight

- public/js/workoutHistory.js
  - add client-side filtering for history and PB list
  - animate statistics and handle PB alert behavior
  - scroll and temporarily highlight PB updates
  - implement PB search and workout table sort controls

- views/addWorkout.ejs
  - keep existing form
  - continue supporting flash messages

- views/editWorkout.ejs
  - keep existing form
  - continue supporting flash messages

- utils/workoutStats.js
  - centralize workout statistics calculation
  - potentially add helper(s) for current PB list and PB recomputation

---

### 2. What changes are required in each file

#### app.js
- POST /addWorkout
  - query the user’s current PB for the exercise before insert
  - compare the submitted weight against that PB
  - insert the workout
  - if the new entry exceeds the current PB, set a PB notification payload
  - redirect to GET /workoutshistory
  - stats update is automatic once the data is inserted

- POST /editWorkout/:id
  - fetch the current workout row first
  - query the max weight for the same exercise for that user, excluding the edited row
  - compare the updated weight against that previous max
  - update the workout row
  - if the edited weight becomes a new PB, set a PB notification payload
  - redirect to GET /workoutshistory

- POST /deleteWorkout/:id
  - determine which exercise was deleted, ideally by selecting the deleted row first
  - delete the row
  - if the deleted row was the current PB for that exercise, the next highest weight becomes the new PB automatically when the current PB query runs
  - redirect to GET /workoutshistory

- GET /workoutshistory
  - fetch all workouts for the current user
  - fetch current personal best weights per exercise
  - compute workout statistics from the fetched workouts
  - pass:
    - workouts
    - stats
    - personalBest
    - optional PB notification data
    - optional highlight information

- Reuse flash and locals for messaging, but add a structured PB notification object rather than only generic success text.

#### views/workoutshistory.ejs
- Add a stats summary section at the top:
  - Total Workouts
  - Total Hours Trained
  - Total Exercises Completed
  - Average Workout Duration

- Add a current Personal Best section showing:
  - exercise name
  - best weight

- Add notification UI for new PB events:
  - show 🎉 New Personal Best!
  - show previous PB and new PB weight
  - show the exercise name

- Add client-side history controls:
  - filter inputs for exercise name and date
  - sort controls for weight and date
  - PB search input to filter current PB list instantly

- Highlight rows:
  - mark the PB list item or workout row for the new PB
  - optionally use Bootstrap contextual classes such as table-success, bg-success, or border-success

#### views/addWorkout.ejs and views/editWorkout.ejs
- No new form fields or routes required
- Ensure current flash support remains
- Keep forms unchanged; notification is displayed after redirect to history

#### utils/workoutStats.js
- Ensure helper returns:
  - totalWorkouts
  - totalHoursTrained
  - totalExercisesCompleted
  - averageWorkoutDuration

- Optionally add helper(s) for:
  - PB detection eligibility
  - current PB mapping per exercise
  - highlight flags

---

### 3. SQL queries required

#### Create / Update PB detection
- New workout PB check:
  - SELECT MAX(weight) AS previous_pb FROM workouts WHERE user_id = ? AND exercise_name = ?

- Edit workout PB check:
  - SELECT MAX(weight) AS previous_pb FROM workouts WHERE user_id = ? AND exercise_name = ? AND workout_id != ?

- Delete workout PB impact
  - if needed explicitly:
    - SELECT MAX(weight) AS new_pb FROM workouts WHERE user_id = ? AND exercise_name = ?
  - but this can also be implicit because GET /workoutshistory recomputes PBs

#### Current PB list
- SELECT exercise_name, MAX(weight) AS best_weight FROM workouts WHERE user_id = ? GROUP BY exercise_name ORDER BY exercise_name ASC

#### Workout history
- SELECT * FROM workouts WHERE user_id = ? ORDER BY workout_date DESC, workout_id DESC

#### Workout statistics
- Option 1: compute from fetched rows in JS
- Option 2: use aggregate query
  - SELECT COUNT(*) AS totalWorkouts, SUM(duration) AS totalDuration, AVG(duration) AS averageDuration FROM workouts WHERE user_id = ?

---

### 4. CRUD workflow

#### CREATE
1. User submits POST /addWorkout
2. App queries previous PB for that exercise
3. App inserts workout
4. If the weight is new PB:
   - set notification data
5. Redirect to /workoutshistory
6. GET /workoutshistory reloads stats and PBs automatically

#### READ
1. GET /workoutshistory
2. App loads:
   - all workouts
   - current PB list
   - workout statistics
3. Render page with:
   - history table
   - stats cards
   - PB list
   - optional new PB alert

#### UPDATE
1. User submits POST /editWorkout/:id
2. App fetches the current workout and queries previous PB excluding that row
3. App updates the workout row
4. If updated weight is a new PB:
   - set PB notification data
5. Redirect to /workoutshistory
6. Read flow refreshes stats and PBs

#### DELETE
1. User submits POST /deleteWorkout/:id
2. App optionally fetches the deleted row’s exercise before delete
3. App deletes the workout row
4. Redirect to /workoutshistory
5. Read flow refreshes stats and PBs
6. If the deleted entry was the current PB, the next highest weight is reflected in the PB list automatically

---

### 5. Personal Best comparison and recalculation logic

#### New workout
- Load previous_pb = MAX(weight) for the same exercise and user
- If no previous PB exists: new workout is PB by default
- If new_weight > previous_pb: mark new PB
- If new_weight <= previous_pb: no PB notification

#### Edit workout
- Load existing workout row and query MAX(weight) for same exercise excluding this workout
- If updated_weight > previous_max_excluding_current: mark new PB
- If updated_weight <= previous_max_excluding_current: no PB notification
- This also handles cases where the edited row was already the PB and either stays PB or loses it

#### Delete workout
- If the deleted row was the current PB:
  - GET /workoutshistory recomputes MAX(weight) for that exercise
  - the next highest weight becomes the new PB
- No user-facing “PB demoted” message is required unless you choose to add one later

#### Recalculation principle
- Always derive current PBs from the current workouts table
- Do not persist PB values separately in the database
- Use the same query pattern in history rendering and PB detection

---

### 6. How JavaScript will be used for notifications and dynamic user feedback

#### Primary approach: server-side rendering
- Use flash messages and view locals to render the notification after redirect
- This keeps the workflow inside existing routes and avoids new APIs

#### JavaScript enhancements
- Implement a client-side script that works with workoutshistory.ejs and the rendered PB notification data.
- Dynamic Personal Best notification:
  - display a Bootstrap alert when a new PB is achieved after Create or Update
  - automatically fade out the alert after a few seconds
  - show the exercise name, previous PB, and new PB weight

- Automatic highlighting:
  - automatically scroll to the Personal Best section when a new PB exists
  - temporarily highlight the updated PB row or card
  - remove the highlight after a few seconds

- Workout History filtering:
  - add filters for exercise name, date range, and sort by weight or date
  - filter the table in-browser without reloading the page

- Personal Best search:
  - add a search box that filters the current PB list instantly as the user types

- Statistics animation:
  - animate the Workout Statistics numbers on page load from 0 to final values
  - use a lightweight counter animation inside the stats cards

- Integration with CRUD workflow:
  - server-side routes still provide PB notification state after Create, Update, or Delete
  - client-side JS uses that state to display interactive feedback
  - filtering and search enhance the Read experience without changing routes

#### Notification data structure
- Pass to the view:
  - pbNotification = { exerciseName, oldPB, newPB, isNewPB }
  - highlightExercise = 'Bench Press'
- Render only when pbNotification.isNewPB === true

---

### 7. Step-by-step implementation plan

1. Review current app.js workout CRUD and history route.
2. Confirm utils/workoutStats.js helper shape and extend if needed.
3. Implement PB detection in POST /addWorkout:
   - query previous PB
   - insert workout
   - set PB notification if applicable
4. Implement PB detection in POST /editWorkout/:id:
   - query previous PB excluding current workout
   - update row
   - set PB notification if applicable
5. Implement delete support in POST /deleteWorkout/:id:
   - optionally fetch deleted row’s exercise
   - delete row
   - let history render recalculate PBs
6. Update GET /workoutshistory:
   - fetch workouts
   - fetch current PBs
   - compute stats
   - include notification/highlight context
7. Update views/workoutshistory.ejs:
   - stats cards
   - current PB section
   - PB alert block
   - highlight PB rows
   - add filters and PB search UI
   - include the workoutHistory JS script
   - keep history table unchanged
8. Add client-side JavaScript in public/js/workoutHistory.js or inline in workoutshistory.ejs:
   - fade PB alerts automatically
   - scroll to the PB section on new PB
   - temporarily highlight updated PB rows/cards
   - animate statistics numbers
   - filter workouts by exercise, date, and sort order without reload
   - search the Personal Best list instantly
9. Verify views/addWorkout.ejs and views/editWorkout.ejs keep flash support intact.
10. Test:
   - new workout that sets a new PB
   - edit workout to create a new PB
   - edit workout without creating PB
   - delete PB workout and verify next PB
   - confirm stats refresh correctly
   - verify client-side filtering and PB search work without reload
   - verify PB alert auto-fades and scroll/highlight behavior works

---

### 8. Important constraints

- No new pages or duplicate routes
- No schema changes unless absolutely needed later
- Reuse existing session auth, connection, and project layout
- Keep all logic within current routes and views
