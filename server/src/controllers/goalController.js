import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createGoal,
  createMilestone,
  deleteGoal,
  deleteMilestone,
  listGoals,
  updateGoal,
  updateMilestone,
} from '../services/goalService.js';

export const getGoals = asyncHandler(async (req, res) => {
  const goals = await listGoals(req.user.id);
  res.json({ goals });
});

export const postGoal = asyncHandler(async (req, res) => {
  const goal = await createGoal(req.user.id, req.body);
  res.status(201).json({ goal });
});

export const patchGoal = asyncHandler(async (req, res) => {
  const goal = await updateGoal(req.user.id, req.params.id, req.body);
  res.json({ goal });
});

export const removeGoal = asyncHandler(async (req, res) => {
  await deleteGoal(req.user.id, req.params.id);
  res.status(204).send();
});

export const postMilestone = asyncHandler(async (req, res) => {
  const milestone = await createMilestone(req.user.id, req.params.id, req.body);
  res.status(201).json({ milestone });
});

export const patchMilestone = asyncHandler(async (req, res) => {
  const milestone = await updateMilestone(
    req.user.id,
    req.params.id,
    req.params.milestoneId,
    req.body
  );
  res.json({ milestone });
});

export const removeMilestone = asyncHandler(async (req, res) => {
  await deleteMilestone(req.user.id, req.params.id, req.params.milestoneId);
  res.status(204).send();
});

