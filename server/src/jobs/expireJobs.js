const cron = require('node-cron')
const jobModel = require('../models/job.model')

async function expireJobs() {
    try {
        const result = await jobModel.updateMany(
            {
                status: 'active',
                expiresAt: {
                    $lte: new Date()
                }
            },
            {
                $set: {
                    status: 'expired'
                }
            }
        );

        console.log(`${result.modifiedCount} jobs expired successfully`);

    }
    catch (error) {
        console.log("Error while expiring jobs:", error);

    }
}

// Run job expiry check every day at midnight
cron.schedule('0 0 * * *', () => {
    console.log("Running automatic job expiry task...");
    expireJobs();
});

module.exports = expireJobs