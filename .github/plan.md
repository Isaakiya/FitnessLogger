## Workout Statistics and Personal Best Plan

This feature should extend the current authenticated workout history page rather than creating a separate dashboard. Because the existing database stores one row per exercise entry, the workout statistics should be based on workout records, and the personal best should be based on the highest weight recorded for each exercise.

### 1. Files to modify

1. app.js
   - Add the logic for fetching workout statistics and personal best values for the logged-in user.
   - Extend the existing authenticated workout history route so it returns the workout list together with the new summary data.

2. views/workoutshistory.ejs
   - Add a summary section at the top of the page for the new metrics.
   - Add a second section for personal best results.
   - Keep the existing workout table visible below the new summary.

3. Optional: views/partial/navbar.ejs
   - Only if you want to add a navigation link to the statistics section later.

### 2. What each file should do

#### app.js
- Keep using the existing session authentication middleware.
- For the logged-in user, query:
  - total number of workout records,
  - total training hours,
  - total exercises completed,
  - average workout duration.
- Query the highest weight lifted for each exercise for that user.
- Pass all of this data into the workout history view.

#### views/workoutshistory.ejs
- Show the following summary cards:
  - Total Workouts
  - Total Hours Trained
  - Total Exercises Completed
  - Average Workout Duration
- Show a personal best section listing each exercise and its highest recorded weight.
- Use Bootstrap styling to keep it consistent with the existing design.

#### views/partial/navbar.ejs
- Optional enhancement only. Can be used later for a “Statistics” or “Dashboard” link.

### 3. SQL queries and endpoints needed

#### SQL queries
Use the existing workouts table and filter by the logged-in user ID.

1. Statistics query
- Count the number of workout rows for the user.
- Sum the duration column for the user.
- Calculate the average duration for the user.
- Since each row represents one exercise entry, “Total Exercises Completed” should be treated as the number of workout records for the user.

2. Personal best query
- Group the user’s workout rows by exercise name.
- Find the maximum weight for each exercise.
- Return the exercise name and its highest weight.

#### Endpoint
- Keep the existing authenticated route:
  - GET /workoutshistory

This route should:
- fetch the workouts for the current user,
- fetch the summary statistics,
- fetch the personal best results,
- render all of them in the workout history page.

### Recommended interpretation
- Total Workouts = number of workout records
- Total Exercises Completed = same as total workout records, because each row is one exercise entry
- Total Hours Trained = total duration converted from minutes to hours
- Average Workout Duration = average duration per workout record

This approach is simple, consistent, and aligned with the current database design.