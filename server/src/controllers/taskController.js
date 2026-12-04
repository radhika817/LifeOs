import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createTask,
  deleteTask,
  listTasks,
  toggleTaskStatus,
  updateTask,
} from '../services/taskService.js';

export const getTasks = asyncHandler(async (req, res) => {
  const tasks = await listTasks(req.user.id, req.query);
  res.json({ tasks });
});

export const postTask = asyncHandler(async (req, res) => {
  const task = await createTask(req.user.id, req.body);
  res.status(201).json({ task });
});

export const patchTask = asyncHandler(async (req, res) => {
  const task = await updateTask(req.user.id, req.params.id, req.body);
  res.json({ task });
});

export const toggleTask = asyncHandler(async (req, res) => {
  const task = await toggleTaskStatus(req.user.id, req.params.id);
  res.json({ task });
});

export const removeTask = asyncHandler(async (req, res) => {
  await deleteTask(req.user.id, req.params.id);
  res.status(204).send();
});

