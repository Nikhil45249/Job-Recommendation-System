
require('dotenv').config();

const connectDB = require('./src/db/db');
const app = require('./src/app');
const expireJobs = require('./src/jobs/expireJobs');
const startJoobleScheduler = require('./src/jobs/joobleScheduler');

async function startServer() {
    await connectDB();

    // Run expiry check once after database connection
    await expireJobs();

    // Start the daily Jooble importer scheduler.
    startJoobleScheduler();

    app.listen(3000, () => {
        console.log("Server is running on port 3000.");
    });
}

startServer();
