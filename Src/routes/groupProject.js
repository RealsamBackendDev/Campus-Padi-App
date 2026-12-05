const express = require('express');
const router = express.Router();
const {
  createProject,
  searchProjects,
  getProjectById,
  applyToProject,
  respondToApplication,
  getMyProjects,
  getMyApplications,
  closeProject,
  completeProject,
} = require('../controllers/groupProjectController');
const { authenticate } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { groupProject, z } = require('../validators');

router.post('/', authenticate, validate(groupProject.create), createProject);
router.get('/', authenticate, searchProjects);
router.get('/my-projects', authenticate, getMyProjects);
router.get('/my-applications', authenticate, getMyApplications);
router.get('/:id', authenticate, getProjectById);
router.post('/apply', authenticate, validate(z.object({ projectId: z.string().uuid(), message: z.string().trim().max(500).optional() })), applyToProject);
router.patch('/applications/:applicationId/respond', authenticate, respondToApplication);
router.patch('/:id/close', authenticate, closeProject);
router.patch('/:id/complete', authenticate, completeProject);

module.exports = router;