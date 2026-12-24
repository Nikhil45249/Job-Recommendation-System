
const cron = require('node-cron');
const { spawn } = require('child_process');
const path = require('path');

let importProcess = null;

function startJoobleScheduler() {

    cron.schedule(
        '0 6 * * *',
        () => {

            // Prevent overlapping importer processes.
            if (importProcess) {
                console.log(
                    'Jooble import is already running. Skipping this schedule.'
                );
                return;
            }

            console.log('\n================================');
            console.log('SCHEDULED JOOBLE IMPORT STARTED');
            console.log('================================\n');

            const importerPath = path.join(
                __dirname,
                '../../api-practice.js'
            );

            importProcess = spawn(
                process.execPath,
                [importerPath],
                {
                    cwd: path.join(__dirname, '../..'),
                    stdio: 'inherit'
                }
            );

            importProcess.on('error', (error) => {
                console.error(
                    'Could not start Jooble importer:',
                    error.message
                );

                importProcess = null;
            });

            importProcess.on('close', (code) => {
                console.log(
                    '\nScheduled Jooble importer exited with code:',
                    code
                );

                importProcess = null;
            });
        },
        {
            timezone: 'Asia/Kolkata'
        }
    );

    console.log(
        'Jooble scheduler started. Daily import scheduled for 6:00 AM IST.'
    );
}

module.exports = startJoobleScheduler;
