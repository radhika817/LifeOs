import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createHabit,
  deleteHabit,
  listHabits,
  logHabitDay,
  updateHabit,
} from '../services/habitService.js';

export const getHabits = asyncHandler(async (req, res) => {
  const habits = await listHabits(req.user.id);
  res.json({ habits });
});

export const postHabit = asyncHandler(async (req, res) => {
  const habit = await createHabit(req.user.id, req.body);
  res.status(201).json({ habit });
});

export const patchHabit = asyncHandler(async (req, res) => {
  const habit = await updateHabit(req.user.id, req.params.id, req.body);
  res.json({ habit });
});

export const removeHabit = asyncHandler(async (req, res) => {
  await deleteHabit(req.user.id, req.params.id);
  res.status(204).send();
});

export const postHabitLog = asyncHandler(async (req, res) => {
  const log = await logHabitDay(req.user.id, req.params.id, req.body);
  res.status(201).json({ log });
});

