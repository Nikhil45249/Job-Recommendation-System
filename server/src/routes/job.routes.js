
const express = require('express');
const routes = express.Router();

const authMiddleware = require('../middlewares/auth.middleware');
const adminMiddleware = require('../middlewares/admin.middleware');

const jobController = require('../controllers/job.controller');

// Admin-only job creation
routes.post(
    '/',
    authMiddleware,
    adminMiddleware,
    jobController.createJob
);

routes.get('/',jobController.getAllJobs)
routes.get('/search',jobController.searchJob)
routes.get('/:id',jobController.getJobById)
routes.get('/:id/sources',authMiddleware,jobController.getJobSources)
routes.put('/:id',authMiddleware,adminMiddleware,jobController.updateJob)
routes.patch('/:id/close',authMiddleware,adminMiddleware,jobController.closeJob)


module.exports = routes;
