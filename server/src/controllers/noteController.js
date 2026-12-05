import { asyncHandler } from '../utils/asyncHandler.js';
import {
  createNote,
  createNoteFromUrl,
  deleteNote,
  listNotes,
  searchNotes,
  updateNote,
} from '../services/noteService.js';

export const getNotes = asyncHandler(async (req, res) => {
  const notes = await listNotes(req.user.id, req.query);
  res.json({ notes });
});

export const getNotesSearch = asyncHandler(async (req, res) => {
  const q = typeof req.query.q === 'string' ? req.query.q : '';
  const result = await searchNotes(req.user.id, q);
  res.json(result);
});

export const postNote = asyncHandler(async (req, res) => {
  const note = await createNote(req.user.id, req.body);
  res.status(201).json({ note });
});

export const postNoteFromUrl = asyncHandler(async (req, res) => {
  const note = await createNoteFromUrl(req.user.id, req.body.url, req.body.tags);
  res.status(201).json({ note });
});

export const patchNote = asyncHandler(async (req, res) => {
  const note = await updateNote(req.user.id, req.params.id, req.body);
  res.json({ note });
});

export const removeNote = asyncHandler(async (req, res) => {
  await deleteNote(req.user.id, req.params.id);
  res.status(204).send();
});

