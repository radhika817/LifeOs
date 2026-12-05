import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createMemory,
  deleteMemory,
  listMemories,
} from '../services/memoryService.js';

export const getMemories = asyncHandler(async (req, res) => {
  const memories = await listMemories(req.user.id);
  res.json({ memories });
});

export const postMemory = asyncHandler(async (req, res) => {
  const memory = await createMemory(req.user.id, req.body);
  res.status(201).json({ memory });
});

export const removeMemory = asyncHandler(async (req, res) => {
  await deleteMemory(req.user.id, req.params.id);
  res.status(204).send();
});

